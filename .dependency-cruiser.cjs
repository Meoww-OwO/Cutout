const layers = ["app", "studio", "browser", "core"];

function direction(layer, index)
{
    return { name: layer + "-direction", severity: "error", from: { path: "^" + layer + "/" }, to: { path: "^(" + layers.slice(0, index).join("|") + "|entry)/" } };
}

const cycle = { name: "no-cycles", severity: "error", from: {}, to: { circular: true } };
const modulesByLayer = { studio: ["photo", "preferences", "shared"], browser: ["photo", "preferences", "shared"], core: ["photo", "preferences", "shared"] };

function boundaries([layer, modules])
{
    return modules.map(name => ({ name: layer + "-" + name, severity: "error", from: { path: "^" + layer + "/" + name + "/" }, to: { path: "^" + layer + "/(?!" + name + "/|shared/)" } }));
}

module.exports = { forbidden: [cycle, ...layers.map(direction), ...Object.entries(modulesByLayer).flatMap(boundaries)], options: { doNotFollow: { path: "node_modules" }, tsPreCompilationDeps: true } };
