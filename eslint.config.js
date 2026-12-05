"use strict";

const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
	js.configs.recommended,
	{
		languageOptions: { ecmaVersion: 2018, sourceType: "commonjs" },
		rules: {
			"indent": ["error", "tab", { "SwitchCase": 1 }],
			"no-console": "off",
			"no-var": "error",
			"no-trailing-spaces": "error",
			"prefer-const": "error",
			"quotes": ["error", "double", { "avoidEscape": true, "allowTemplateLiterals": true }],
			"semi": ["error", "always"],
		},
	},
	{
		ignores: ["admin/**"],
		languageOptions: { globals: { ...globals.node, ...globals.mocha } },
	},
	{
		files: ["admin/**/*.js"],
		languageOptions: { sourceType: "script", globals: globals.browser },
	},
	{
		files: ["admin/index_m.js"],
		languageOptions: { globals: { $: "readonly", M: "readonly", socket: "readonly", _: "readonly" } },
	},
	{
		files: ["widgets/**/*.js"],
		languageOptions: {
			sourceType: "script",
			globals: { ...globals.browser, vis: "readonly", $: "readonly", systemDictionary: "readonly", systemLang: "readonly", _: "readonly", module: "readonly" },
		},
	},
	{
		files: ["admin/words.js"],
		rules: { "indent": ["error", 2] },
	},
];
