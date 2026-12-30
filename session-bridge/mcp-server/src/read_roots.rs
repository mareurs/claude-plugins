//! The path rule of `fork-guard --read-root`: a fork reads inside the named folders only, and
//! nothing whose name says that it holds secrets (README, Fork limits). Every doubt refuses.
//!
//! The rule judges the path a call names, not what a search finds: a Grep over a folder prints
//! the lines of every file below it that git does not ignore, hidden and secret names included.

use serde_json::Value;
use std::path::{Component, Path, PathBuf};

// The names below are lower case: a name is compared without regard to case.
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
const SECRET_EXTENSIONS: [&str; 13] = [
    ".pem", ".key", ".p12", ".pfx", ".jks", ".tfvars", ".tfstate", ".enc", ".ppk", ".p8", ".gpg",
    ".kdbx", ".asc",
];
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
const DATA_EXTENSIONS: [&str; 7] = [".json", ".toml", ".yaml", ".yml", ".ini", ".xml", ".txt"];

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
                return Err("give a Glob `pattern` with no `..` that does not start at `/`, and the folder in `path`".into());
            }
            "path"
        }
        _ => return Err(format!("{tool} has no path rule: use Read, Grep or Glob")),
    };
    let ask = || format!("give an absolute path in `{key}`, {inside}");
    let given = match input.get(key) {
        Some(Value::String(path)) => path,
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
    let real = path
        .canonicalize()
        .map_err(|_| "that path does not exist: give an absolute path that does")?;
    let Some(root) = roots.iter().find(|r| real.starts_with(r)) else {
        return Err(format!(
            "that path is outside the folders this fork may read: give an absolute path {inside}"
        ));
    };
    // The part of the path as given that lies below the root, however the root was reached.
    let below_given = path
        .ancestors()
        .find(|a| a.canonicalize().is_ok_and(|real| real == *root))
        .and_then(|a| path.strip_prefix(a).ok())
        .unwrap_or(&path);
    let below_real = real.strip_prefix(root).unwrap_or(&real);
    let folder = real.is_dir();
    if names_secret(below_given, folder) || names_secret(below_real, folder) {
        return Err("that name is kept for secrets: answer without it".into());
    }
    Ok(())
}

/// Whether a Glob `pattern` can name a place outside the folder it searches.
fn leaves_folder(pattern: &str) -> bool {
    Path::new(pattern).is_absolute() || pattern.split(['/', '{', '}', ',']).any(|p| p == "..")
}

/// Whether some part of `below` names a secret. `folder`: the last part is a folder.
fn names_secret(below: &Path, folder: bool) -> bool {
    let mut parts = below.components().peekable();
    while let Some(part) = parts.next() {
        let Some(name) = part.as_os_str().to_str().map(str::to_lowercase) else {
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
    let ssh_key = ["id_rsa", "id_dsa", "id_ecdsa", "id_ed25519"]
        .iter()
        .filter_map(|key| name.strip_prefix(key))
        .any(|rest| !rest.starts_with(|c: char| c.is_ascii_alphanumeric()));
    SECRET_NAMES.contains(&name)
        || SECRET_DIRS.contains(&name)
        // The profile folders of Claude Code; `.claude-plugin` holds a manifest, not a login.
        || name == ".claude"
        || (name.starts_with(".claude-") && name != ".claude-plugin")
        || SECRET_EXTENSIONS.iter().any(|e| name.ends_with(e))
        || name.starts_with(".env.")
        || name.ends_with(".env")
        || name.starts_with("secrets.")
        || (ssh_key && !name.ends_with(".pub"))
        || (name.ends_with(".json")
            && (name.contains("secret") || name.starts_with("service-account")))
        || (name.contains("credentials")
            && (extension.is_empty() || DATA_EXTENSIONS.contains(&extension)))
}
