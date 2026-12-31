//! The path rule of `fork-guard --read-root`: a fork reads inside the named folders only, and
//! nothing whose name says that it holds secrets (README, Fork limits). Every doubt refuses.
//!
//! A call is judged by the path it names. A Grep finds files itself, so an allowed one also gets
//! `grep_exclusions`, which makes ripgrep skip the same names. A Glob lists names, no contents.

use serde_json::Value;
use std::path::{Component, Path, PathBuf};

// The names below are lower case: a name is compared without regard to the case of its ASCII
// letters. `is_secret_name` and `grep_exclusions` are both built from them.
const SECRET_NAMES: [&str; 13] = [
    ".env",
    "credentials.json",
    ".credentials.json",
    "oauth-token",
    "telegram.env",
    ".netrc",
    ".git-credentials",
    ".envrc",
    ".npmrc",
    ".pypirc",
    ".pgpass",
    ".mcp.json",
    "terraform.tfvars",
];
const SECRET_PREFIXES: [&str; 1] = ["secrets."];
const SECRET_SUFFIXES: [&str; 15] = [
    ".env", ".envrc", ".pem", ".key", ".p12", ".pfx", ".jks", ".tfvars", ".tfstate", ".enc",
    ".ppk", ".p8", ".gpg", ".kdbx", ".asc",
];
/// A private key has one of these names, alone or before a mark such as `_old`; `.pub` is public.
const SSH_KEYS: [&str; 4] = ["id_rsa", "id_dsa", "id_ecdsa", "id_ed25519"];
/// Environment files, alone or before a mark such as `~` or `.local`.
const ENV_FILES: [&str; 2] = [".env", ".envrc"];
/// The end of a copy: it is as secret as the name before it.
const COPY_SUFFIXES: [&str; 5] = ["~", ".bak", ".old", ".orig", ".swp"];
/// Folders whose contents are secret wherever they are.
const SECRET_DIRS: [&str; 8] = [
    ".ssh",
    ".aws",
    ".gnupg",
    ".git",
    ".docker",
    ".kube",
    ".codescout",
    ".terraform",
];
/// Common words, so they name a secret as a folder only, never as a file.
const PLAIN_SECRET_DIRS: [&str; 6] = [
    "secrets",
    "secret",
    "private",
    "certs",
    "keys",
    "credentials",
];
/// A `credentials` name is a secret with one of these or with no extension, not as source code.
const DATA_EXTENSIONS: [&str; 13] = [
    ".json",
    ".toml",
    ".yaml",
    ".yml",
    ".ini",
    ".xml",
    ".txt",
    ".csv",
    ".tsv",
    ".conf",
    ".cfg",
    ".cnf",
    ".properties",
];

/// Why a fork held to `roots` may not make this call of Read, Grep or Glob, or `None` when it
/// may. `cwd` is where the tool resolves a relative path, and where a search with no `path` runs.
pub fn why_refused(
    tool: &str,
    input: &Value,
    cwd: Option<&Path>,
    roots: &[PathBuf],
) -> Option<String> {
    judge(tool, input, cwd, roots).err()
}

/// The `glob` of a Grep held to folders: ripgrep skips every name that `names_secret` refuses,
/// except a name that is not UTF-8.
/// Some globs skip more than the rule refuses, none less. A `/` stands only at the end of a glob,
/// so each is matched against a name alone, never against the folders above the searched one.
/// The tool splits the text at spaces and commas, so no glob holds one, or a brace.
pub fn grep_exclusions() -> String {
    let names = SECRET_NAMES.iter().chain(&SECRET_DIRS);
    let mut globs: Vec<String> = names.map(|n| any_case(n)).collect();
    globs.extend(SECRET_PREFIXES.map(|p| format!("{}*", any_case(p))));
    globs.extend(SECRET_SUFFIXES.map(|s| format!("*{}", any_case(s))));
    // Every copy goes, also one of a plain file.
    globs.extend(COPY_SUFFIXES.map(|s| format!("*{}", any_case(s))));
    for key in SSH_KEYS.map(any_case) {
        globs.push(format!("{key}[!a-zA-Z0-9]*"));
        globs.push(key);
    }
    // The bare names are in `SECRET_NAMES`.
    globs.extend(ENV_FILES.map(|n| format!("{}[!a-zA-Z0-9]*", any_case(n))));
    globs.push(format!("*{}[!a-zA-Z0-9]*", any_case(".env")));
    // `.claude-plugin` goes too: a glob cannot except one name.
    globs.extend(
        [
            ".claude",
            ".claude-*",
            "*secret*.json",
            "service-account*.json",
        ]
        .map(any_case),
    );
    // A `credentials` name with no extension ends in the word or goes on without a dot.
    let credentials = any_case("*credentials");
    globs.extend(DATA_EXTENSIONS.map(|e| format!("{credentials}*{}", any_case(e))));
    globs.push(format!("{credentials}[!.]*"));
    globs.push(credentials);
    globs.extend(PLAIN_SECRET_DIRS.map(|d| format!("{}/", any_case(d))));
    let negated: Vec<String> = globs.iter().map(|g| format!("!{g}")).collect();
    negated.join(" ")
}

/// A glob for `text` in any case of its ASCII letters.
fn any_case(text: &str) -> String {
    text.chars()
        .map(|c| match c.is_ascii_alphabetic() {
            true => format!("[{}{}]", c.to_ascii_lowercase(), c.to_ascii_uppercase()),
            false => c.to_string(),
        })
        .collect()
}

fn judge(tool: &str, input: &Value, cwd: Option<&Path>, roots: &[PathBuf]) -> Result<(), String> {
    let roots: Vec<PathBuf> = roots
        .iter()
        .map(|r| r.canonicalize())
        .collect::<std::io::Result<_>>()
        .map_err(|_| "a folder named for this fork cannot be opened: answer from what you know")?;
    let names: Vec<_> = roots.iter().map(|r| r.display().to_string()).collect();
    let inside = format!("inside {}", names.join(", "));
    if !input.is_object() {
        return Err(format!("give the input as an object, with a path {inside}"));
    }
    let key = match tool {
        "Read" => "file_path",
        // A glob of ripgrep overrides `.gitignore` and the hidden-file filter.
        "Grep" if input.get("glob").is_some() => {
            return Err("Grep takes no `glob` here: leave it out and narrow `path`".into())
        }
        "Grep" => "path",
        "Glob" => {
            if input["pattern"].as_str().is_none_or(leaves_folder) {
                return Err("give a Glob `pattern` with no part that can match `..` (two dots or two `[...]`) that does not start at `/`, and the folder in `path`".into());
            }
            "path"
        }
        _ => return Err(format!("{tool} has no path rule: use Read, Grep or Glob")),
    };
    let ask = || format!("give an absolute path in `{key}`, {inside}");
    let given = match input.get(key) {
        Some(Value::String(path)) if tool != "Read" || !path.is_empty() => path,
        // A search with no `path` runs in `cwd`.
        None if tool != "Read" => "",
        _ => return Err(ask()),
    };
    // The tool expands `~`, trims a path and folds `..` before it follows a symlink: it would
    // open another file than the one judged here.
    let rewritten = given.starts_with('~')
        || given.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}') != given
        || Path::new(given)
            .components()
            .any(|c| c == Component::ParentDir);
    if rewritten {
        return Err(format!(
            "give an absolute path with no `~`, `..` or outer space, {inside}"
        ));
    }
    let path = match cwd {
        _ if Path::new(given).is_absolute() => PathBuf::from(given),
        Some(cwd) if cwd.is_absolute() => cwd.join(given),
        _ => return Err(ask()),
    };
    // `/proc` and `/dev/fd` lead elsewhere in the tool's process than in this one.
    if path.starts_with("/proc") || path.starts_with("/dev") {
        return Err(ask());
    }
    let real = path.canonicalize().map_err(|e| match e.kind() {
        std::io::ErrorKind::NotFound => {
            format!("that path does not exist: give an absolute path that does, {inside}")
        }
        _ => format!("that path cannot be opened: give another absolute path, {inside}"),
    })?;
    // The nearest one, so the order of nested folders does not matter.
    let holds = roots.iter().filter(|r| real.starts_with(r));
    let Some(root) = holds.max_by_key(|r| r.components().count()) else {
        return Err(format!(
            "that path is outside the folders this fork may read: give an absolute path {inside}"
        ));
    };
    // The part of the path as given that lies below a root, however the root was reached.
    let below_given = path
        .ancestors()
        .find(|a| a.canonicalize().is_ok_and(|real| roots.contains(&real)))
        .and_then(|a| path.strip_prefix(a).ok())
        .unwrap_or(&path);
    let below_real = real.strip_prefix(root).unwrap_or(&real);
    let folder = real.is_dir();
    if names_secret(below_given, folder) || names_secret(below_real, folder) {
        return Err("that name is kept for secrets: answer without it".into());
    }
    Ok(())
}

/// Whether a Glob `pattern` can name a place outside the folder it searches: once its braces are
/// expanded it starts at `/` or has a part that can be `..`, or a brace alternative starts at `/`.
fn leaves_folder(pattern: &str) -> bool {
    let mut open = vec![pattern.to_owned()];
    let mut seen = 0;
    while let Some(p) = open.pop() {
        seen += 1;
        if seen > 256 {
            return true;
        }
        // The last `{` opens a group that holds no other one.
        let group = p
            .rsplit_once('{')
            .and_then(|(head, rest)| Some((head, rest.split_once('}')?)));
        if let Some((head, (alternatives, tail))) = group {
            if alternatives.split(',').any(|a| a.starts_with('/')) {
                return true;
            }
            open.extend(alternatives.split(',').map(|a| format!("{head}{a}{tail}")));
        } else if p.starts_with('/') || p.split('/').any(can_be_dot_dot) {
            return true;
        }
    }
    false
}

/// Whether one part of a pattern can be `..`: a `[...]` can stand for a dot, `\` for nothing.
fn can_be_dot_dot(part: &str) -> bool {
    let mut read = String::new();
    let mut chars = part.chars();
    while let Some(c) = chars.next() {
        match c {
            '[' => {
                chars.find(|&c| c == ']');
                read.push('.');
            }
            '\\' => {}
            c => read.push(c),
        }
    }
    read == ".."
}

/// Whether some part of `below` names a secret. `folder`: the last part is a folder.
fn names_secret(below: &Path, folder: bool) -> bool {
    let mut parts = below.components().peekable();
    while let Some(part) = parts.next() {
        let Some(name) = part.as_os_str().to_str().map(str::to_ascii_lowercase) else {
            return true;
        };
        let is_folder = folder || parts.peek().is_some();
        if is_secret_name(&name) || (is_folder && PLAIN_SECRET_DIRS.contains(&name.as_str())) {
            return true;
        }
    }
    false
}

fn is_secret_name(name: &str) -> bool {
    let extension = name
        .rfind('.')
        .filter(|&i| i > 0)
        .map_or("", |i| &name[i..]);
    // Alone, or before anything but a letter or a digit.
    let marked = |names: &[&str]| {
        names
            .iter()
            .filter_map(|n| name.strip_prefix(n))
            .any(|rest| !rest.starts_with(|c: char| c.is_ascii_alphanumeric()))
    };
    let copy = |end: &&str| name.strip_suffix(*end).is_some_and(is_secret_name);
    COPY_SUFFIXES.iter().any(copy)
        || SECRET_NAMES.contains(&name)
        || SECRET_DIRS.contains(&name)
        // The profile folders of Claude Code; `.claude-plugin` holds a manifest, not a login.
        || name == ".claude"
        || (name.starts_with(".claude-") && name != ".claude-plugin")
        || SECRET_PREFIXES.iter().any(|p| name.starts_with(p))
        || SECRET_SUFFIXES.iter().any(|s| name.ends_with(s))
        || (marked(&SSH_KEYS) && !name.ends_with(".pub"))
        || marked(&ENV_FILES)
        // `prod.env~`, `prod.env.bak`; `a.envoy.yaml` is no environment file.
        || name.match_indices(".env").any(|(i, env)| {
            let rest = &name[i + env.len()..];
            rest.starts_with(|c: char| !c.is_ascii_alphanumeric())
        })
        || (name.ends_with(".json")
            && (name.contains("secret") || name.starts_with("service-account")))
        || (name.contains("credentials")
            && (extension.is_empty() || DATA_EXTENSIONS.contains(&extension)))
}
