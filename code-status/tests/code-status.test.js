import { expect, test } from 'claude-code/testing';
const STATUS = {
    plugin: 'code-status',
    component: 'StatusLine',
    surface: 'terminal',
    props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 140 },
};
test('the status line draws the pet with the gauges on its first row', async ($, on) => {
    const store = {};
    const ran = [];
    on('state.get', (_, e) => ({ value: store[JSON.stringify(e)] ?? { value: null, version: 0 } }));
    on('state.set', (_, e) => {
        store[JSON.stringify({ plugin: e.plugin, key: e.key })] = { value: e.value, version: 1 };
        return { value: { version: 1 } };
    });
    on('session.cwd', () => ({ value: '/work/repo' }));
    on('session.info', () => ({ value: { transcriptPath: '/c/projects/p/abc-123.jsonl', configRoot: '/c' } }));
    on('session.usage', () => ({
        value: {
            startedAt: 0,
            context: { window: 200000, percent: 34 },
            rateLimits: [{ kind: 'five_hour', percentUsed: 12, resetsAt: new Date(Date.now() + 7800000).toISOString() }],
            cost: { usd: 0.42 },
        },
    }));
    on('process.run', (_, e) => {
        ran.push(e.argv);
        return {
            value: {
                exitCode: 0,
                stderr: '',
                stdout: e.argv[0] === 'git' ? '## master...origin/master [ahead 1]\n M a.ts\n' : '  ◈|◈|◈\n  /\\_/\\  Fox · flow\n (°‿°)>\n',
            },
        };
    });
    on('clock.now', () => ({ value: Date.now() }));
    on('ui.status', () => ({ value: undefined }));
    on('session.start', (_, e) => ({ cwd: e.cwd }));
    let seen = null;
    on('ui.render', ($, e) => {
        seen = e.props.text;
        const { Text } = $.ui.resolve(e);
        return <Text>engine</Text>;
    });
    await $.session.start({ cwd: '/work/repo', surface: 'terminal', isInteractive: true });
    console.log('ran:', JSON.stringify(ran.map(a => a.slice(0, 3))));
    const ui = await $.ui.mount({ ...STATUS });
    await ui.find({ type: 'Text' });
    console.log('TEXT:', JSON.stringify(seen));
    expect(seen).toContain('Fox');
    expect(seen).toContain('master');
    expect(seen).toContain('34%');
    await ui.unmount();
});
