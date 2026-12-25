/*! dendrograph-core | MIT License | https://github.com/mugeikug/dendrograph */
function e(e, t) {
	let n = [...t.filter((e) => e.tag === void 0), ...t.filter((e) => e.tag !== void 0)], r = (e) => {
		let t = e.isTriangle || e.roof ? 1 : e.children.length, i = Array.from({ length: t }, () => ({}));
		for (let { specs: t, tag: r } of n) (r === void 0 || r === e.branchTag) && i.forEach((e, n) => Object.assign(e, t.length === 1 ? t[0] : t[n]));
		i.some((e) => e.widthPt !== void 0 || e.lineType !== void 0) && (e.branchStyles = i), e.children.forEach(r);
	};
	n.length > 0 && r(e);
}
function t(e, t, n) {
	let r = e.branchStyles?.[t];
	return {
		widthPt: r?.widthPt ?? n,
		lineType: r?.lineType ?? "solid"
	};
}
function n(e) {
	if (e.label.length > 0 || e.isTriangle || e.roof || e.children.length < 2) return -1;
	let t = e.children.flatMap((t, n) => e.branchStyles?.[n]?.lineType === "none" ? [] : [n]);
	return t.length === 1 ? t[0] : -1;
}
function r(e, r, i = () => !1) {
	let a = [], o = (e, a, o) => {
		let s = i(e.node.path) ? -1 : n(e.node);
		if (s < 0) return -1;
		let c = t(e.node, s, r);
		return c.widthPt === a && c.lineType === o ? s : -1;
	}, s = (e, n) => {
		if (e.node.roof || e.node.rows) return e.children.forEach((e) => s(e, -1));
		e.children.forEach((i, c) => {
			let { widthPt: l, lineType: u } = t(e.node, c, r);
			if (i.node.shared) return;
			let d = u === "none" ? -1 : o(i, l, u);
			if (u !== "none" && c !== n) {
				let t = i;
				for (let e = d; e >= 0; e = o(t, l, u)) t = t.children[e];
				a.push({
					from: e,
					to: t,
					widthPt: l,
					lineType: u
				});
			}
			s(i, d);
		});
	};
	return s(e, -1), a;
}
function i(e, n, r) {
	let i = [], a = (e) => {
		e.children.forEach((o, s) => {
			let c = o.node.shared;
			if (c) {
				let a = n.get(c.path), { widthPt: l, lineType: u } = t(e.node, s, r);
				a && u !== "none" && i.push({
					from: e,
					slot: o,
					to: a,
					widthPt: l,
					lineType: u,
					around: c.path.startsWith(`${e.node.path}-`)
				});
			}
			a(o);
		});
	};
	return a(e), i;
}
function a(e, t) {
	return (t === "double" ? 3 : 1) * e / 2;
}
function o(e, t) {
	return `${e}\u0001${t}`;
}
var s = {
	shape: "curve",
	headTo: "arrow",
	headFrom: "none",
	lineType: "solid"
}, c = 3 / 4;
function l(e) {
	return e / c;
}
function u(e, t, n, r = !1) {
	let i = f(e, t, n, r);
	return i && `${d(i.dash)} ${d(i.gap)}`;
}
var d = (e) => Math.round(e * 1e3) / 1e3;
function f(e, t, n, r = !1) {
	if (e === "solid" || e === "wavy" || e === "double") return;
	let i = e === "dashed" ? 4 * t : 0, a = 2.5 * t;
	if (n === void 0 || !(n > 0) || !(a > 0)) return {
		dash: i,
		gap: a
	};
	let o = i + a, s = Math.max(r ? 4 : e === "dashed" ? 3 : 4, Math.round((r ? n : n + a) / o)), c = n / (r ? s * o : s * o - a);
	return {
		dash: i * c,
		gap: a * c
	};
}
function p(e, t, n) {
	let r = t.get(e);
	return {
		shape: r?.shape ?? s.shape,
		headTo: r?.headTo ?? s.headTo,
		headFrom: r?.headFrom ?? s.headFrom,
		widthPx: l(r?.widthPt ?? n),
		lineType: r?.lineType ?? s.lineType,
		color: r?.color ?? "000000",
		...r?.label && { label: r.label },
		side: r?.side ?? "below"
	};
}
var m = new Map("aliceblue:f0f8ff antiquewhite:faebd7 aqua:00ffff aquamarine:7fffd4 azure:f0ffff beige:f5f5dc bisque:ffe4c4 black:000000 blanchedalmond:ffebcd blue:0000ff blueviolet:8a2be2 brown:a52a2a burlywood:deb887 cadetblue:5f9ea0 chartreuse:7fff00 chocolate:d2691e coral:ff7f50 cornflowerblue:6495ed cornsilk:fff8dc crimson:dc143c cyan:00ffff darkblue:00008b darkcyan:008b8b darkgoldenrod:b8860b darkgray:a9a9a9 darkgreen:006400 darkgrey:a9a9a9 darkkhaki:bdb76b darkmagenta:8b008b darkolivegreen:556b2f darkorange:ff8c00 darkorchid:9932cc darkred:8b0000 darksalmon:e9967a darkseagreen:8fbc8f darkslateblue:483d8b darkslategray:2f4f4f darkslategrey:2f4f4f darkturquoise:00ced1 darkviolet:9400d3 deeppink:ff1493 deepskyblue:00bfff dimgray:696969 dimgrey:696969 dodgerblue:1e90ff firebrick:b22222 floralwhite:fffaf0 forestgreen:228b22 fuchsia:ff00ff gainsboro:dcdcdc ghostwhite:f8f8ff gold:ffd700 goldenrod:daa520 gray:808080 green:008000 greenyellow:adff2f grey:808080 honeydew:f0fff0 hotpink:ff69b4 indianred:cd5c5c indigo:4b0082 ivory:fffff0 khaki:f0e68c lavender:e6e6fa lavenderblush:fff0f5 lawngreen:7cfc00 lemonchiffon:fffacd lightblue:add8e6 lightcoral:f08080 lightcyan:e0ffff lightgoldenrodyellow:fafad2 lightgray:d3d3d3 lightgreen:90ee90 lightgrey:d3d3d3 lightpink:ffb6c1 lightsalmon:ffa07a lightseagreen:20b2aa lightskyblue:87cefa lightslategray:778899 lightslategrey:778899 lightsteelblue:b0c4de lightyellow:ffffe0 lime:00ff00 limegreen:32cd32 linen:faf0e6 magenta:ff00ff maroon:800000 mediumaquamarine:66cdaa mediumblue:0000cd mediumorchid:ba55d3 mediumpurple:9370db mediumseagreen:3cb371 mediumslateblue:7b68ee mediumspringgreen:00fa9a mediumturquoise:48d1cc mediumvioletred:c71585 midnightblue:191970 mintcream:f5fffa mistyrose:ffe4e1 moccasin:ffe4b5 navajowhite:ffdead navy:000080 oldlace:fdf5e6 olive:808000 olivedrab:6b8e23 orange:ffa500 orangered:ff4500 orchid:da70d6 palegoldenrod:eee8aa palegreen:98fb98 paleturquoise:afeeee palevioletred:db7093 papayawhip:ffefd5 peachpuff:ffdab9 peru:cd853f pink:ffc0cb plum:dda0dd powderblue:b0e0e6 purple:800080 rebeccapurple:663399 red:ff0000 rosybrown:bc8f8f royalblue:4169e1 saddlebrown:8b4513 salmon:fa8072 sandybrown:f4a460 seagreen:2e8b57 seashell:fff5ee sienna:a0522d silver:c0c0c0 skyblue:87ceeb slateblue:6a5acd slategray:708090 slategrey:708090 snow:fffafa springgreen:00ff7f steelblue:4682b4 tan:d2b48c teal:008080 thistle:d8bfd8 tomato:ff6347 turquoise:40e0d0 violet:ee82ee wheat:f5deb3 white:ffffff whitesmoke:f5f5f5 yellow:ffff00 yellowgreen:9acd32".split(" ").map((e) => e.split(":"))), h = (e) => Math.round(Math.max(0, Math.min(255, e))).toString(16).padStart(2, "0");
function g(e) {
	let t = e.trim().toLowerCase(), n = /^(.+?)\s*!\s*(\d+(?:\.\d+)?)$/.exec(t);
	if (n) {
		let e = g(n[1]), t = Number(n[2]);
		if (e === void 0 || t > 100) return;
		let r = (n) => h(255 + (parseInt(e.slice(n, n + 2), 16) - 255) * t / 100);
		return r(0) + r(2) + r(4);
	}
	let r = m.get(t);
	if (r) return r;
	let i = /^#([0-9a-f]{6})$/.exec(t);
	if (i) return i[1];
	if (i = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t), i) return i[1] + i[1] + i[2] + i[2] + i[3] + i[3];
	if (i = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(t), i && [
		i[1],
		i[2],
		i[3]
	].every((e) => Number(e) <= 255)) return h(Number(i[1])) + h(Number(i[2])) + h(Number(i[3]));
}
var _ = class extends Error {
	position;
	messageEn;
	constructor(e, t, n) {
		super(e), this.name = "ParseError", this.messageEn = t, this.position = n;
	}
};
function v(e) {
	let t = [], n = 0, r = !1, i = 0;
	for (let a = 0; a < e.length; a++) {
		let o = e[a];
		if (o === "\\") {
			a++;
			continue;
		}
		o === "\"" ? r = !r : !r && o === "(" ? n++ : !r && o === ")" ? n-- : !r && n === 0 && o === "," && (t.push(e.slice(i, a).trim()), i = a + 1);
	}
	return t.push(e.slice(i).trim()), t;
}
function y(e) {
	let t = e.trim();
	return t.length >= 2 && t.startsWith("\"") && t.endsWith("\"") ? t.slice(1, -1).replace(/\\(["\\])/g, "$1") : t;
}
function b(e, t, n, r) {
	let i = /* @__PURE__ */ new Map(), a = (e, t) => {
		throw new _(`\\${n} の${e}`, `In \\${n}, ${t}`, r);
	};
	for (let n of v(e)) {
		if (n === "") continue;
		let e = /^([A-Za-z]+)\s*=\s*([\s\S]*)$/.exec(n);
		if (e) {
			let n = e[1].toLowerCase(), r = t.find((e) => e.key === n);
			r || a(`"${e[1]}" という項目はありません(使えるもの: ${t.map((e) => e.key).join(", ")})`, `there is no setting "${e[1]}" (use one of ${t.map((e) => e.key).join(", ")})`);
			let o = r.read(e[2]);
			o === void 0 && a(`${r.ja}(${n}=)には ${r.accepts} を書いてください: "${e[2].trim()}"`, `the ${r.en} (${n}=) takes ${r.acceptsEn}: "${e[2].trim()}"`), i.has(n) && a(`${r.ja}(${n}=)が2回書かれています`, `the ${r.en} (${n}=) is given twice`), i.set(n, o);
			continue;
		}
		let r = t.find((e) => !e.namedOnly && !i.has(e.key) && e.read(n) !== void 0);
		if (!r) {
			let e = t.find((e) => !e.namedOnly && e.read(n) !== void 0);
			e && a(`"${n}" を入れる所がありません(${e.ja}は書かれています。2つ目なら ${t.filter((e) => e.read(n) !== void 0).map((e) => `${e.key}=`).join(" / ")} のように名前を付けてください)`, `there is no place left for "${n}" (name it, as in ${t.filter((e) => !e.namedOnly && e.read(n) !== void 0).map((e) => `${e.key}=`).join(" / ")})`);
			let r = t.filter((e) => !e.namedOnly);
			a(`"${n}" は読めません(${r.map((e) => `${e.ja}: ${e.accepts}`).join("、")}。${t.filter((e) => e.namedOnly).map((e) => `${e.ja}は ${e.key}= を付けて書きます`).join("、")})`, `"${n}" is not a value it takes (${r.map((e) => `${e.en}: ${e.acceptsEn}`).join("; ")})`);
		}
		i.set(r.key, r.read(n));
	}
	return i;
}
function x(e, t, n, r) {
	return {
		key: e,
		ja: t,
		en: n,
		read: (e) => {
			let t = e.trim().toLowerCase();
			return r.includes(t) ? t : void 0;
		},
		accepts: r.join(" / "),
		acceptsEn: `one of ${r.join(" / ")}`
	};
}
function S(e, t, n, r = !1) {
	return {
		key: e,
		ja: t,
		en: n,
		read: (e) => {
			let t = /^(\d+(?:\.\d+)?|\.\d+)\s*pt$/i.exec(e.trim());
			if (!t) return;
			let n = Number(t[1]);
			return n > 0 || r && n === 0 ? n : void 0;
		},
		accepts: "2pt のような pt 単位の値",
		acceptsEn: "a length in pt, such as 2pt"
	};
}
function C(e) {
	let t = [], n = (e, r) => {
		e.arrowTag !== void 0 && t.push({
			name: e.arrowTag,
			node: e,
			depth: r
		});
		let i = /* @__PURE__ */ new Map();
		for (let n of [...e.label, ...e.triangleYield ?? []]) {
			if (n.anchor === void 0) continue;
			let a = i.get(n.anchor) ?? 0;
			i.set(n.anchor, a + 1), t.push({
				name: n.anchor,
				node: e,
				depth: r,
				anchor: n.anchor,
				...a > 0 && { occurrence: a }
			});
		}
		e.children.forEach((e) => n(e, r + 1));
	};
	return n(e, 0), t;
}
function w(e) {
	let t = /* @__PURE__ */ new Map();
	C(e).forEach(({ name: e, node: n, depth: r, anchor: i, occurrence: a }, o) => {
		t.set(e, [...t.get(e) ?? [], {
			node: n,
			depth: r,
			order: o,
			...i !== void 0 && { anchor: i },
			...a !== void 0 && { occurrence: a }
		}]);
	});
	let n = [];
	for (let [e, r] of t) {
		if (r.length < 2) continue;
		let t = [...r].sort((e, t) => e.depth === t.depth ? t.order - e.order : t.depth - e.depth);
		for (let r = 0; r < t.length - 1; r++) {
			let i = t[r], a = t[r + 1];
			n.push({
				id: `${T(i.node.path, i.anchor, i.occurrence)}->${T(a.node.path, a.anchor, a.occurrence)}`,
				fromPath: i.node.path,
				toPath: a.node.path,
				tag: e,
				...i.anchor !== void 0 && { fromAnchor: i.anchor },
				...a.anchor !== void 0 && { toAnchor: a.anchor },
				...i.occurrence !== void 0 && { fromOccurrence: i.occurrence },
				...a.occurrence !== void 0 && { toOccurrence: a.occurrence }
			});
		}
	}
	for (let t of e.links ?? []) n.push({
		id: `${T(t.fromPath, t.fromAnchor)}=>${T(t.toPath, t.toAnchor)}`,
		fromPath: t.fromPath,
		toPath: t.toPath,
		tag: t.key,
		...t.fromAnchor !== void 0 && { fromAnchor: t.fromAnchor },
		...t.toAnchor !== void 0 && { toAnchor: t.toAnchor }
	});
	return n;
}
function T(e, t, n) {
	return t === void 0 ? e : n ? `${e}\`${t}#${n}` : `${e}\`${t}`;
}
var ee = /[\s[\]]/;
function te(e) {
	let t = [], n = "", r = () => {
		n.length > 0 && t.push({
			text: n,
			script: "normal"
		}), n = "";
	}, i = (e, n) => {
		r();
		let i = e.filter((e) => e.text.length > 0);
		if (i.length === 0) {
			n !== void 0 && t.push({
				text: "",
				script: e[0]?.script ?? "normal",
				anchor: n
			});
			return;
		}
		n !== void 0 && (i[0] = {
			...i[0],
			anchor: n
		}, i.length > 1 && (i[0].anchorSpan = i.length)), t.push(...i);
	}, a = 0;
	for (; a < e.length;) {
		let o = e[a];
		if (o === "_" && e[a + 1] === "_") {
			let t = /^_+/.exec(e.slice(a))[0];
			n += t, a += t.length;
			continue;
		}
		if (o === "_" || o === "^") {
			let t = o === "_" ? "sub" : "sup";
			if (e[a + 1] === "{") {
				let n = E(e, a + 1);
				if (n >= 0) {
					let { anchor: r, end: o } = le(e, n + 1);
					i(ce(e.slice(a + 2, n), t), r), a = o;
					continue;
				}
			} else {
				let n = /^[^\s\x60]+/.exec(e.slice(a + 1));
				if (n) {
					i([{
						text: n[0],
						script: t
					}], void 0), a += 1 + n[0].length;
					continue;
				}
			}
		}
		if (o === "\\" && /^\\(it|bf)\{/.test(e.slice(a, a + 4))) {
			let t = E(e, a + 3);
			if (t >= 0) {
				let { anchor: n, end: r } = le(e, t + 1);
				i([{
					text: e.slice(a + 4, t),
					script: e[a + 1] === "i" ? "italic" : "bold"
				}], n), a = r;
				continue;
			}
		}
		if (o === "\\") {
			let n = ae(e, a);
			if (n) {
				r(), t.push({
					text: "",
					script: "normal",
					space: n.space
				}), a = n.end;
				continue;
			}
		}
		if (o === "{") {
			let t = E(e, a), { anchor: n, end: r } = t >= 0 ? le(e, t + 1) : {
				anchor: void 0,
				end: 0
			};
			if (n !== void 0) {
				i(te(e.slice(a + 1, t)), n), a = r;
				continue;
			}
		}
		if (/\s/.test(o)) {
			n.endsWith(" ") || (n += " "), a++;
			continue;
		}
		n += o, a++;
	}
	return r(), t.map((e) => /[\uE000-\uE00D]/.test(e.text) ? {
		...e,
		text: fe(e.text)
	} : e);
}
var ne = {
	",": 3 / 18,
	":": 4 / 18,
	">": 4 / 18,
	";": 5 / 18,
	"!": -3 / 18
}, re = {
	quad: 1,
	qquad: 2,
	enspace: .5,
	enskip: .5,
	thinspace: 1 / 6,
	negthinspace: -1 / 6
}, ie = {
	pt: 1,
	mm: 72 / 25.4,
	cm: 72 / 2.54,
	in: 72
};
function ae(e, t) {
	let n = e[t + 1];
	if (n === " ") return {
		space: {
			word: !0,
			tex: "\\ "
		},
		end: t + 2
	};
	if (n !== void 0 && ne[n] !== void 0) return {
		space: {
			em: ne[n],
			tex: `\\${n}`
		},
		end: t + 2
	};
	let r = /^\\([A-Za-z]+)\s*/.exec(e.slice(t, t + 40));
	if (!r) return;
	if (re[r[1]] !== void 0) return {
		space: {
			em: re[r[1]],
			tex: `\\${r[1]}`
		},
		end: t + r[0].length
	};
	let i = /^\\hspace\*?\s*\{\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*(em|pt|mm|cm|in)\s*\}/.exec(e.slice(t, t + 60));
	if (!i) return;
	let a = Number(i[1]);
	return {
		space: i[2] === "em" ? {
			em: a,
			tex: `\\hspace{${i[1]}em}`
		} : {
			pt: a * ie[i[2]],
			tex: `\\hspace{${i[1]}${i[2]}}`
		},
		end: t + i[0].length
	};
}
function oe(e) {
	let t = e.replace(/^\s+/, ""), n = t.length;
	for (; n > 0 && /\s/.test(t[n - 1]);) {
		let e = 0;
		for (let r = n - 2; r >= 0 && t[r] === "\\"; r--) e++;
		if (e % 2 == 1) break;
		n--;
	}
	return t.slice(0, n);
}
function se(e, t) {
	let n = 0;
	for (let r = t; r < e.length; r++) if (e[r] === "\\") r++;
	else if (e[r] === "{") n++;
	else if (e[r] === "}" && --n === 0) return r;
	return -1;
}
function E(e, t) {
	let n = 0;
	for (let r = t; r < e.length; r++) if (e[r] === "{") n++;
	else if (e[r] === "}" && --n === 0) return r;
	return -1;
}
function ce(e, t) {
	let n = [], r = 0;
	for (let i = 0; i < e.length; i++) {
		if (e[i] !== "\\" || !/^\\(it|bf)\{/.test(e.slice(i, i + 4))) continue;
		let a = E(e, i + 3);
		if (a < 0) break;
		i > r && n.push({
			text: e.slice(r, i),
			script: t
		}), n.push({
			text: e.slice(i + 4, a),
			script: t,
			style: e[i + 1] === "i" ? "italic" : "bold"
		}), r = a + 1, i = a;
	}
	return (r < e.length || n.length === 0) && n.push({
		text: e.slice(r),
		script: t
	}), n;
}
function le(e, t) {
	let n = RegExp(`^${pe.slice(3, -2)}`).exec(e.slice(t));
	return n ? {
		anchor: me(n[1]),
		end: t + n[0].length
	} : {
		anchor: void 0,
		end: t
	};
}
var ue = [
	[
		/\\\\/g,
		"",
		"\\"
	],
	[
		/\\`/g,
		"",
		"`"
	],
	[
		/\\\[/g,
		"",
		"["
	],
	[
		/\\\]/g,
		"",
		"]"
	],
	[
		/\\\{/g,
		"",
		"{"
	],
	[
		/\\\}/g,
		"",
		"}"
	],
	[
		/\\_/g,
		"",
		"_"
	],
	[
		/\\\^/g,
		"",
		"^"
	],
	[
		/\\~/g,
		"",
		"~"
	],
	[
		/\\@/g,
		"",
		"@"
	],
	[
		/\\#/g,
		"",
		"#"
	],
	[
		/\\%/g,
		"",
		"%"
	],
	[
		/\\&/g,
		"",
		"&"
	],
	[
		/\\=/g,
		"",
		"="
	]
];
function de(e) {
	return ue.reduce((e, [t, n]) => e.replace(t, n), e);
}
function fe(e) {
	return ue.reduce((e, [, t, n]) => e.split(t).join(n), e);
}
var pe = String.raw`(?:\x60(\{[^{}]*\}|[^\s\x60~@$\[\]{}\\_^,]+))?`;
function me(e) {
	if (e !== void 0) return (e.startsWith("{") ? e.slice(1, -1) : e).trim();
}
function D(e, t = !0) {
	let n = t ? oe(e) : e, r = [], i = 0, a = 0, o = (e) => {
		if (e <= i) return;
		let t = n.slice(i, e).replace(/\\\$/g, "$");
		r.push(...te(de(t)));
	};
	for (; a < n.length;) {
		let e = n[a];
		if (e === "\\") {
			let e = /^\\([rl])lap\s*\{/.exec(n.slice(a, a + 12)), t = e ? se(n, a + e[0].length - 1) : -1;
			if (e && t >= 0) {
				o(a);
				let s = e[1] === "r" ? "right" : "left";
				r.push(...D(n.slice(a + e[0].length, t), !1).map((e) => ({
					...e,
					lap: e.lap ?? s
				}))), a = t + 1, i = a;
				continue;
			}
			a += 2;
			continue;
		}
		if (e === "$") {
			let e = n[a + 1] === "$", t = e ? "$$" : "$", s = a + t.length, c = s, l = -1;
			for (; c < n.length;) {
				if (n[c] === "\\") {
					c += 2;
					continue;
				}
				if (n.startsWith(t, c)) {
					l = c;
					break;
				}
				c++;
			}
			if (l === -1) {
				a++;
				continue;
			}
			o(a), a = l + t.length;
			let u = RegExp(`^${pe.slice(3, -2)}`).exec(n.slice(a)), d = u ? me(u[1]) : void 0;
			r.push({
				text: n.slice(s, l),
				script: "math",
				display: e,
				...d !== void 0 && { anchor: d }
			}), u && (a += u[0].length), i = a;
			continue;
		}
		a++;
	}
	return o(n.length), r;
}
function he(e) {
	if (!(e.length < 2 || e[0] !== "=")) return ve(e.slice(1));
}
function ge(e, t) {
	if (!t.shared?.length) return;
	let n = /* @__PURE__ */ new Map(), r = (e) => {
		e.arrowTag !== void 0 && !e.shared && !n.has(e.arrowTag) && n.set(e.arrowTag, e), e.children.forEach(r);
	};
	r(e);
	let i = C(e);
	for (let { node: e, pos: n } of t.shared) {
		let t = e.arrowTag;
		if (t !== void 0 && i.filter((e) => e.name === t).length > 1) throw new _(`"=${e.shared.name}~${t}" の "${t}" は \\path の端にしか使えないので、ほかの所には付けられません`, `The name "${t}" on "=${e.shared.name}~${t}" is only for a \\path to end at, so it cannot be used anywhere else`, n);
	}
	for (let { node: e, pos: r } of t.shared) {
		let t = e.shared.name, i = n.get(t);
		if (!i) throw new _(`"~${t}" の付いた節点がありません`, `No node is named "~${t}"`, r);
		let a = e.path.slice(0, e.path.lastIndexOf("-"));
		if (a === i.path || a.startsWith(`${i.path}-`)) throw new _(`"=${t}" は、自分を含む節点を指せません`, `"=${t}" cannot stand for a node it is part of`, r);
		e.shared = {
			name: t,
			path: i.path,
			label: i.label
		};
	}
}
function O(e) {
	for (; e.pos < e.input.length && /\s/.test(e.input[e.pos]);) e.pos++;
}
function _e(e) {
	let t = e.pos;
	for (; e.pos < e.input.length;) {
		let t = e.input[e.pos];
		if (t === "\\") {
			e.pos += 2;
			continue;
		}
		if (t === "{") {
			let t = e.pos;
			e.pos++;
			let n = 1;
			for (; e.pos < e.input.length && n > 0;) {
				if (e.input[e.pos] === "\\") {
					e.pos += 2;
					continue;
				}
				e.input[e.pos] === "{" ? n++ : e.input[e.pos] === "}" && n--, e.pos++;
			}
			if (n > 0) throw new _("\"{\" に対応する \"}\" がありません", "\"{\" has no matching \"}\"", t);
			continue;
		}
		if (t === "$") {
			let t = e.pos, n = e.input[e.pos + 1] === "$" ? "$$" : "$";
			e.pos += n.length;
			let r = !1;
			for (; e.pos < e.input.length;) {
				if (e.input[e.pos] === "\\") {
					e.pos += 2;
					continue;
				}
				if (e.input.startsWith(n, e.pos)) {
					e.pos += n.length, r = !0;
					break;
				}
				e.pos++;
			}
			r || (e.pos = t + 1);
			continue;
		}
		if (ee.test(t)) break;
		e.pos++;
	}
	return e.input.slice(t, e.pos);
}
function ve(e) {
	if (e.length < 2 || e[0] !== "{" || e[e.length - 1] !== "}") return e;
	let t = 0;
	for (let n = 0; n < e.length; n++) if (e[n] === "\\") n++;
	else if (e[n] === "{") t++;
	else if (e[n] === "}" && (t--, t === 0)) return n === e.length - 1 ? e.slice(1, -1) : e;
	return e;
}
function ye(e) {
	let t = 0;
	for (let n = 0; n < e.length; n++) {
		let r = e[n];
		if (r === "\\") {
			n++;
			continue;
		}
		if (r === "{") t++;
		else if (r === "}") t--;
		else if (r === "~" && t === 0) return {
			rest: e.slice(0, n).replace(/\\~/g, "~"),
			arrowTag: ve(e.slice(n + 1))
		};
	}
	return { rest: e.replace(/\\~/g, "~") };
}
function be(e) {
	let t = [], n = 0, r = 0;
	for (let i = 0; i < e.length; i++) {
		let a = e[i];
		if (a === "\\") {
			i++;
			continue;
		}
		if (a === "$") {
			let t = e[i + 1] === "$" ? "$$" : "$", n = e.indexOf(t, i + t.length);
			n >= 0 && (i = n + t.length - 1);
			continue;
		}
		a === "{" ? r++ : a === "}" ? r-- : a === " " && r === 0 && (t.push(e.slice(n, i)), n = i + 1);
	}
	return t.push(e.slice(n)), t.map(ve).join(" ");
}
var xe = ["△", "▲"];
function Se(e, t) {
	let { rest: n, arrowTag: r } = ye(e), i = n, a = !1;
	if (t) {
		for (let e of xe) if (i.endsWith(e)) {
			a = !0, i = i.slice(0, -e.length);
			break;
		}
		!a && i.endsWith("!") && (a = !0, i = i.slice(0, -1));
	}
	return i = ve(i), {
		rest: i,
		isTriangle: a,
		arrowTag: r
	};
}
function Ce(e) {
	let t = /^@(?:\{([^{}]*)\}|([^\s[\]{}\\@]+))/.exec(e.input.slice(e.pos, e.pos + 200));
	if (!t) {
		if (e.input[e.pos] !== "@") return;
		throw new _("\"]@\" の後に名前(番号など)が必要です", "A name (such as a number) is needed after \"]@\"", e.pos);
	}
	return e.pos += t[0].length, (t[1] ?? t[2]).trim();
}
function we(e) {
	let t = {
		input: e.input,
		pos: e.pos
	};
	for (;;) {
		O(t);
		let e = t.input[t.pos];
		if (e === void 0 || e === "]") return !1;
		if (e === "[") return !0;
		if (_e(t).length === 0) return !1;
	}
}
function Te(e, t, n, r) {
	let i = [], a = [], o = (e, n) => ({
		path: `${t}-${i.length}`,
		label: e,
		children: [],
		isTriangle: !1,
		...n !== void 0 && { arrowTag: n }
	}), s = () => {
		a.length > 0 && i.push(o(D(be(a.join(" "))))), a = [];
	};
	for (;;) {
		if (O(e), e.pos >= e.input.length) throw new _("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		if (e.input[e.pos] === "]") {
			e.pos++;
			break;
		}
		if (e.input[e.pos] === "[") {
			s(), i.push(k(e, `${t}-${i.length}`));
			continue;
		}
		let n = _e(e), { rest: r, arrowTag: c } = Se(n, !1);
		if (c === void 0) {
			a.push(n);
			continue;
		}
		s(), i.push(o(D(r), c));
	}
	s();
	let c = Ce(e);
	return {
		path: t,
		label: n,
		children: i,
		isTriangle: !1,
		roof: !0,
		arrowTag: r,
		...c !== void 0 && { branchTag: c }
	};
}
function k(e, t) {
	if (e.input[e.pos] !== "[") throw new _("\"[\" が必要です", "\"[\" expected", e.pos);
	e.pos++;
	let n = /\s/.test(e.input[e.pos] ?? "");
	O(e);
	let { rest: r, isTriangle: i, arrowTag: a } = Se(n ? "" : _e(e), !0), o = D(r);
	if (O(e), i) {
		let n = e.pos;
		if (we(e)) return Te(e, t, o, a);
		let r = 1;
		for (; e.pos < e.input.length && r > 0;) {
			let t = e.input[e.pos];
			if (t === "\\") e.pos++;
			else if (t === "[") r++;
			else if (t === "]" && (r--, r === 0)) break;
			e.pos++;
		}
		if (e.input[e.pos] !== "]") throw new _("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		let i = be(e.input.slice(n, e.pos).trim().replace(/\s+/g, " "));
		e.pos++;
		let s = Ce(e);
		return {
			path: t,
			label: o,
			children: [],
			isTriangle: !0,
			triangleYield: i.length > 0 ? D(i) : void 0,
			arrowTag: a,
			...s !== void 0 && { branchTag: s }
		};
	}
	let s = [];
	for (;;) {
		if (O(e), e.pos >= e.input.length) throw new _("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		if (e.input[e.pos] === "]") {
			e.pos++;
			break;
		}
		if (e.input[e.pos] === "[") s.push(k(e, `${t}-${s.length}`));
		else {
			let n = e.pos, r = _e(e);
			if (r.length === 0) throw new _(`予期しない文字です: "${e.input[e.pos]}"`, `Unexpected character: "${e.input[e.pos]}"`, n);
			let { rest: i, arrowTag: a } = ye(r), o = he(i);
			if (o !== void 0) {
				let r = {
					path: `${t}-${s.length}`,
					label: [],
					children: [],
					isTriangle: !1,
					shared: {
						name: o,
						path: "",
						label: []
					},
					...a !== void 0 && { arrowTag: a }
				};
				(e.shared ??= []).push({
					node: r,
					pos: n
				}), s.push(r);
				continue;
			}
			let { rest: c, arrowTag: l } = Se(r, !1);
			s.push({
				path: `${t}-${s.length}`,
				label: D(c),
				children: [],
				isTriangle: !1,
				arrowTag: l
			});
		}
	}
	let c = Ce(e);
	return {
		path: t,
		label: o,
		children: s,
		isTriangle: !1,
		arrowTag: a,
		...c !== void 0 && { branchTag: c }
	};
}
var Ee = [
	"curve",
	"square",
	"rounded"
], De = [
	"arrow",
	"wedge",
	"none",
	"circle",
	"square",
	"diamond"
], A = [
	"solid",
	"dashed",
	"dotted",
	"double"
], Oe = [...A, "wavy"], ke = [
	"above",
	"below",
	"left",
	"right"
], Ae = [{
	key: "label",
	ja: "ラベル",
	en: "label",
	read: (e) => {
		let t = y(e);
		return t.length > 0 ? D(t) : void 0;
	},
	accepts: "\"Agree\" のような文字列",
	acceptsEn: "a text such as \"Agree\"",
	namedOnly: !0
}, {
	...x("labelpos", "ラベルの位置", "label position", [
		"above",
		"below",
		"on"
	]),
	namedOnly: !0
}], j = {
	key: "color",
	ja: "色",
	en: "color",
	read: g,
	accepts: "gray や #808080 などの色",
	acceptsEn: "a color such as gray or #808080"
}, je = [
	x("shape", "形状", "shape", Ee),
	x("to", "to側の印", "to-end marker", De),
	x("from", "from側の印", "from-end marker", De),
	S("width", "太さ", "width"),
	x("type", "線種", "line type", A),
	j,
	x("side", "線の通る側", "side", ["above", "below"]),
	...Ae
], Me = [
	x("to", "終点の印", "end marker", De),
	x("from", "始点の印", "start marker", De),
	S("width", "太さ", "width"),
	x("type", "線種", "line type", Oe),
	j,
	S("offset", "枝からの距離", "distance from the branches", !0),
	x("side", "側", "side", ke),
	...Ae
], Ne = [
	x("shape", "形状", "shape", [
		"square",
		"rounded",
		"hull",
		"ellipse"
	]),
	S("width", "枠線の太さ", "outline width"),
	x("type", "枠線の線種", "outline type", [...A, "none"]),
	{
		...j,
		ja: "枠線の色",
		en: "outline color"
	},
	S("padding", "余白", "padding", !0),
	{
		...j,
		key: "fill",
		ja: "塗りの色",
		en: "fill color",
		read: (e) => e.trim().toLowerCase() === "none" ? "none" : g(e),
		accepts: "gray や #808080 などの色、または none",
		acceptsEn: "a color such as gray or #808080, or none"
	}
], Pe = /\\(linestyle|path|domain)(?![A-Za-z])/y;
function Fe(e) {
	Pe.lastIndex = e.pos;
	let t = Pe.exec(e.input);
	if (!t) return null;
	let n = t[1], r = e.pos;
	e.pos = Pe.lastIndex, O(e);
	let i = "";
	if (e.input[e.pos] === "[") {
		let t = !1, r = e.pos + 1;
		for (; r < e.input.length; r++) {
			let n = e.input[r];
			if (n === "\\") r++;
			else if (n === "\"") t = !t;
			else if (n === "]" && !t) break;
		}
		if (r >= e.input.length) throw new _(`\\${n} の "[" に対応する "]" がありません`, `The "[" of \\${n} has no matching "]"`, e.pos);
		i = e.input.slice(e.pos + 1, r), e.pos = r + 1;
	}
	let a = [];
	for (;;) {
		let t = e.pos;
		O(e);
		let n = /\{([^{}]*)\}/y;
		n.lastIndex = e.pos;
		let r = n.exec(e.input);
		if (!r || a.length === 2) {
			e.pos = t;
			break;
		}
		a.push(r[1].trim()), e.pos = n.lastIndex;
	}
	if (n === "domain") {
		if (a.length !== 1) throw new _("\\domain の後には、囲む節点の名前を {名前} の形で1つ書いてください", "\\domain needs the name of one node, as {name}", r);
	} else if (a.length === 0 || n === "path" && a.length !== 2) throw new _(`\\${n} の後には、線を引く節点の名前を ${n === "path" ? "{名前}{名前}" : "{名前} か {名前}{名前}"} の形で書いてください`, `\\${n} needs the names of the nodes it joins, as ${n === "path" ? "{name}{name}" : "{name} or {name}{name}"}`, r);
	return {
		command: n,
		args: i,
		names: a,
		position: r
	};
}
function Ie(e, t, n, r = !1) {
	let i = /* @__PURE__ */ new Map();
	for (let { name: t, node: n, anchor: r } of C(e)) i.set(t, [...i.get(t) ?? [], {
		path: n.path,
		anchor: r,
		...n.shared && { slot: !0 }
	}]);
	let a = (e, t) => {
		let n = i.get(t) ?? [];
		if (n[0]?.slot && e.command !== "path") throw new _(`"=…~${t}" の名前は \\path の端にしか使えません(\\${e.command} では指せません)`, `A name on "=…~${t}" is only for a \\path to end at (\\${e.command} cannot use it)`, e.position);
		if (n.length === 0) throw new _(`\\${e.command} の "${t}" という名前(~${t} か \`${t})がどこにもありません`, `\\${e.command}: the name "${t}" (~${t} or \`${t}) is nowhere in the tree`, e.position);
		if (n.length > 1) throw new _(`"${t}" は${n.length}か所にあるので、\\${e.command} の{ }では指せません。指したい所には、ほかで使っていない名前を付けてください`, `"${t}" is in ${n.length} places, so \\${e.command} cannot tell which one it means. Give the place a name used nowhere else`, e.position);
		return n[0];
	};
	for (let i of t) {
		let t = i.command === "path" ? Me : i.command === "domain" ? Ne : je, s = b(i.args, t, i.command, i.position);
		if (i.command === "domain") {
			let t = s.get("type"), n = (s.has("width") || s.has("color") || t !== void 0) && t !== "none", r = s.get("fill"), o = {
				path: a(i, i.names[0]).path,
				shape: s.get("shape") ?? "square",
				paddingPt: s.get("padding") ?? Re
			};
			(r === void 0 ? !n : r !== "none") && (o.fill = r ?? ze), n && (o.line = {
				widthPt: s.get("width") ?? 1,
				lineType: t ?? "solid",
				color: s.get("color") ?? "000000"
			}), e.domains = [...e.domains ?? [], o];
			continue;
		}
		if (i.command === "linestyle") {
			let t = {};
			s.has("shape") && (t.shape = s.get("shape")), s.has("to") && (t.headTo = s.get("to")), s.has("from") && (t.headFrom = s.get("from")), s.has("width") && (t.widthPt = s.get("width")), s.has("type") && (t.lineType = s.get("type")), s.has("color") && (t.color = s.get("color")), s.has("side") && (t.side = s.get("side"));
			let c = Le(s, i, r ? t.side ?? "below" : "above");
			if (c && (t.label = c), i.names.length === 1) {
				n.set(i.names[0], t);
				continue;
			}
			let [l, u] = i.names, d = a(i, u), f = a(i, l);
			if (d.path === f.path && d.anchor === f.anchor) throw new _("\\linestyle の2つの名前が同じ所を指しています", "The two names in \\linestyle are the same place", i.position);
			let p = o(u, l);
			n.set(p, t);
			let m = {
				fromPath: d.path,
				toPath: f.path,
				key: p,
				...d.anchor !== void 0 && { fromAnchor: d.anchor },
				...f.anchor !== void 0 && { toAnchor: f.anchor }
			};
			e.links = [...(e.links ?? []).filter((e) => e.key !== p), m];
			continue;
		}
		let c = a(i, i.names[1]).path, l = a(i, i.names[0]).path, u = (e, t) => t.startsWith(`${e}-`);
		if (!u(c, l) && !u(l, c)) throw new _(`\\path の2つの節点は、一方がもう一方の下(枝をたどって行ける所)にある必要があります: {${i.names[0]}}{${i.names[1]}}`, `The two nodes of \\path must be one below the other, joined by branches: {${i.names[0]}}{${i.names[1]}}`, i.position);
		let d = {
			fromPath: c,
			toPath: l,
			offsetPt: s.get("offset") ?? Be,
			side: s.get("side") ?? "above",
			headFrom: s.get("from") ?? "none",
			headTo: s.get("to") ?? "arrow",
			lineType: s.get("type") ?? "solid",
			color: s.get("color") ?? "000000"
		};
		s.has("width") && (d.widthPt = s.get("width"));
		let f = Le(s, i);
		f && (d.label = f), e.paths = [...e.paths ?? [], d];
	}
}
function Le(e, t, n = "above") {
	let r = e.get("label"), i = e.get("labelpos") ?? n;
	if (!r) {
		if (e.has("labelpos")) throw new _(`\\${t.command} の labelpos= は label= と一緒に書いてください`, `In \\${t.command}, labelpos= needs a label=`, t.position);
		return;
	}
	return {
		segments: r,
		position: i
	};
}
var Re = 3, ze = "e6e6e6", Be = 4, Ve = /\\treesize\s*\[([^[\]]*)\]/y, He = /\\branchstyle((?:\s*\[[^[\]]*\])+)(?:\s*\{([^{}]*)\})?/y, Ue = /^(\d+(?:\.\d+)?|\.\d+)\s*%$/, We = /^(\d+(?:\.\d+)?|\.\d+)\s*pt$/, Ge = [...A, "none"];
function Ke(e) {
	Ve.lastIndex = e.pos;
	let t = Ve.exec(e.input);
	if (!t) return null;
	let n = t[1].split(",").map((e) => e.trim()).map((t) => {
		if (t === "") return;
		let n = Number(Ue.exec(t)?.[1]) / 100;
		if (n > 0) return n;
		throw new _(`\\treesize には 80% のように0より大きい割合を書いてください: "${t}"`, `\\treesize takes percentages above 0, such as 80%: "${t}"`, e.pos);
	});
	if (n.length > 2) throw new _("\\treesize に書けるのは [縦, 横] の2つまでです", "\\treesize takes at most two values: [height, width]", e.pos);
	e.pos = Ve.lastIndex;
	let r = {};
	return n[0] !== void 0 && (r.height = n[0]), n[1] !== void 0 && (r.width = n[1]), r;
}
function qe(e, t) {
	let n = {};
	for (let r of e.split(",").map((e) => e.trim())) {
		if (r === "") continue;
		let e = Number(We.exec(r)?.[1]);
		if (e > 0 && n.widthPt === void 0) n.widthPt = e;
		else if (Ge.includes(r) && n.lineType === void 0) n.lineType = r;
		else throw new _(`\\branchstyle の [ ] には、太さ(2pt など)と線種(${Ge.join(" / ")})を1つずつ書けます: "${r}"`, `Each [ ] in \\branchstyle takes one width (such as 2pt) and one line type (${Ge.join(" / ")}): "${r}"`, t);
	}
	return n;
}
function Je(e) {
	He.lastIndex = e.pos;
	let t = He.exec(e.input);
	if (!t) return null;
	let n = [...t[1].matchAll(/\[([^[\]]*)\]/g)].map((t) => qe(t[1], e.pos));
	return e.pos = He.lastIndex, t[2] === void 0 ? { specs: n } : {
		specs: n,
		tag: t[2].trim()
	};
}
var M = /\\fontstyle(?![A-Za-z])\s*\[/y;
function Ye(e, t, n) {
	return {
		key: e,
		ja: t,
		en: n,
		read: (e) => {
			let t = e.trim();
			if (/^(serif|sans)$/i.test(t)) return t.toLowerCase();
			if (t.length < 2 || !t.startsWith("\"") || !t.endsWith("\"")) return;
			let n = y(t).trim();
			return n.length > 0 ? n : void 0;
		},
		accepts: "\"STIX Two Text\" のように \" \" で囲んだフォント名、または serif / sans",
		acceptsEn: "a font name in quotes, such as \"STIX Two Text\", or serif / sans"
	};
}
var Xe = [
	Ye("face", "フォント", "font"),
	Ye("cjkface", "和文フォント", "CJK font"),
	S("size", "文字の大きさ", "size"),
	{
		...j,
		ja: "文字の色",
		en: "text color"
	}
];
function Ze(e) {
	if (M.lastIndex = e.pos, !M.exec(e.input)) return null;
	let t = e.pos, n = !1, r = M.lastIndex;
	for (; r < e.input.length; r++) {
		let t = e.input[r];
		if (t === "\\") r++;
		else if (t === "\"") n = !n;
		else if (t === "]" && !n) break;
	}
	if (r >= e.input.length) throw new _("\\fontstyle の \"[\" に対応する \"]\" がありません", "The \"[\" of \\fontstyle has no matching \"]\"", t);
	let i = b(e.input.slice(M.lastIndex, r), Xe, "fontstyle", t);
	e.pos = r + 1;
	let a = {};
	return i.has("face") && (a.face = i.get("face")), i.has("cjkface") && (a.cjkFace = i.get("cjkface")), i.has("size") && (a.sizePt = i.get("size")), i.has("color") && (a.color = i.get("color")), a;
}
var N = /\\newline(?![A-Za-z])/y;
function Qe(e) {
	return N.lastIndex = e.pos, N.test(e.input) ? (e.pos = N.lastIndex, !0) : !1;
}
function $e(e) {
	let t = [k(e, "0")], n = [0], r = !1;
	for (;;) {
		O(e);
		let i = e.pos;
		if (Qe(e)) {
			if (r = !0, O(e), e.input[e.pos] !== "[") throw new _("\\newline の後には木を書いてください", "A tree must follow \\newline", i);
			continue;
		}
		if (e.input[e.pos] !== "[") break;
		t.push(k(e, `0-${t.length}`)), n.push(n[n.length - 1] + +!!r), r = !1;
	}
	if (t.length === 1) return t[0];
	let i = (e) => {
		e.path = `0-0${e.path.slice(1)}`, e.children.forEach(i);
	};
	return i(t[0]), {
		path: "0",
		label: [],
		children: t,
		isTriangle: !1,
		rows: n
	};
}
function et(t) {
	let n = {
		input: t,
		pos: 0
	};
	if (O(n), n.pos >= n.input.length) throw new _("入力が空です", "The input is empty", n.pos);
	let r = $e(n);
	ge(r, n);
	let i = /* @__PURE__ */ new Map(), a = [], o = {}, s = {}, c = [];
	for (;;) {
		O(n);
		let e = Fe(n);
		if (e) {
			c.push(e);
			continue;
		}
		let t = Ke(n);
		if (t) {
			Object.assign(o, t);
			continue;
		}
		let r = Ze(n);
		if (r) {
			Object.assign(s, r);
			continue;
		}
		let i = Je(n);
		if (!i) break;
		a.push(i);
	}
	if (n.pos < n.input.length) {
		let e = n.input.slice(n.pos, n.pos + 20);
		throw new _(`余分な文字があります: "${e}"`, `Unexpected text after the tree: "${e}"`, n.pos);
	}
	return e(r, a), Ie(r, c, i), {
		tree: r,
		lineStyles: i,
		treeSize: o,
		fontStyle: s,
		branchWidthPt: a.filter((e) => e.tag === void 0 && e.specs.length === 1 && e.specs[0].widthPt !== void 0).at(-1)?.specs[0].widthPt
	};
}
var tt = /\\(linestyle|fontstyle|path|domain|branchstyle|treesize)(?![A-Za-z])/y;
function nt(e) {
	let t = 0, n = !1;
	for (let r = 0; r < e.length; r++) {
		let i = e[r];
		if (i === "\\") {
			if (tt.lastIndex = r, t === 0 && !n && tt.test(e)) return r;
			r++;
		} else i === "$" ? n = !n : !n && i === "{" ? t++ : !n && i === "}" && t--;
	}
	return e.length;
}
function rt(e) {
	let t = nt(e), n = e.slice(0, t);
	if (n.trim() === "") throw new _(t < e.length ? "指定の前に文がありません" : "入力が空です", t < e.length ? "There is no sentence before the directives" : "The input is empty", t);
	let r = it(n);
	if (r.length > 1 && r.some((e) => e.text.trim() === "")) throw new _("\\newline の前後には文を書いてください", "There must be words before and after \\newline", r.find((e) => e.text.trim() === "").start);
	let i = (e, t) => ({
		path: t,
		label: D(e.replace(/\s+/g, " ")),
		children: [],
		isTriangle: !1,
		sentence: !0
	}), a = r.length === 1 ? i(n, "0") : {
		path: "0",
		label: [],
		children: r.map((e, t) => i(e.text.trim(), `0-${t}`)),
		isTriangle: !1,
		sentence: !0,
		rows: r.map((e, t) => t)
	}, o = {
		input: e,
		pos: t
	}, s = /* @__PURE__ */ new Map(), c = {}, l = [];
	for (;;) {
		O(o);
		let t = o.pos, n = Fe(o);
		if (n) {
			if (n.command !== "linestyle") throw new _(`\\${n.command} は文では使えません`, `\\${n.command} cannot be used in a sentence`, t);
			l.push(n);
			continue;
		}
		let r = Ze(o);
		if (r) {
			Object.assign(c, r);
			continue;
		}
		tt.lastIndex = o.pos;
		let i = tt.exec(e);
		if (i) throw new _(`\\${i[1]} は文では使えません`, `\\${i[1]} cannot be used in a sentence`, o.pos);
		break;
	}
	if (o.pos < o.input.length) {
		let e = o.input.slice(o.pos, o.pos + 20);
		throw new _(`余分な文字があります: "${e}"`, `Unexpected text after the directives: "${e}"`, o.pos);
	}
	if (Ie(a, l, s, !0), a.rows) {
		let e = (e) => e.split("-")[1], n = /* @__PURE__ */ new Map();
		for (let { name: t, node: r } of C(a)) {
			let i = n.get(t);
			if (i !== void 0 && i !== e(r.path)) throw new _(`"${t}" が別々の行にあります。線は同じ行の中でしか引けません`, `"${t}" is on two different lines: a line can only join parts of the same line`, 0);
			n.set(t, e(r.path));
		}
		for (let n of a.links ?? []) if (e(n.fromPath) !== e(n.toPath)) throw new _("\\linestyle の2つの名前が別々の行にあります。線は同じ行の中でしか引けません", "The two names in \\linestyle are on different lines: a line can only join parts of the same line", t);
	}
	return {
		tree: a,
		lineStyles: s,
		treeSize: {},
		fontStyle: c
	};
}
function it(e) {
	let t = [], n = 0, r = !1, i = 0;
	for (let a = 0; a < e.length; a++) {
		let o = e[a];
		o === "\\" ? (N.lastIndex = a, n === 0 && !r && N.test(e) ? (t.push({
			text: e.slice(i, a),
			start: i
		}), i = N.lastIndex, a = i - 1) : a++) : o === "$" ? r = !r : !r && o === "{" ? n++ : !r && o === "}" && n--;
	}
	return t.push({
		text: e.slice(i),
		start: i
	}), t;
}
function at(e) {
	return et(e).tree;
}
var ot = 512, P = class {
	left = [];
	right = [];
	lo = Infinity;
	hi = -Infinity;
	cover(e, t, n) {
		let r = e + ot;
		if (r < 0) return;
		r < this.lo && (this.lo = r), r > this.hi && (this.hi = r);
		let i = this.left[r];
		(i === void 0 || t < i) && (this.left[r] = t);
		let a = this.right[r];
		(a === void 0 || n > a) && (this.right[r] = n);
	}
	box(e, t, n, r) {
		for (let i = Math.floor(t); i <= Math.floor(r - 1e-9); i++) this.cover(i, e, n);
		return r <= t && this.cover(Math.floor(t), e, n), this;
	}
	segment(e, t, n = 0) {
		let [r, i] = e.y <= t.y ? [e, t] : [t, e], a = r.y - n, o = i.y + n;
		for (let e = Math.floor(a); e <= Math.floor(o - 1e-9) || e === Math.floor(a); e++) {
			let t = Math.max(e - n, r.y), a = Math.min(e + 1 + n, i.y), o = (e) => i.y === r.y ? r.x : r.x + (i.x - r.x) * (e - r.y) / (i.y - r.y), s = t <= a ? [o(t), o(a)] : [o(Math.min(Math.max(e, r.y), i.y))];
			i.y === r.y && s.push(i.x), this.cover(e, Math.min(...s) - n, Math.max(...s) + n);
		}
		return this;
	}
	polygon(e) {
		return e.forEach((t, n) => this.segment(t, e[(n + 1) % e.length])), this;
	}
	ellipse(e, t, n, r) {
		let i = (e + n) / 2, a = (t + r) / 2, o = (n - e) / 2, s = (r - t) / 2;
		for (let e = Math.floor(t); e <= Math.floor(r - 1e-9); e++) {
			let t = Math.min(Math.max(a, e), e + 1), n = s > 0 ? 1 - ((t - a) / s) ** 2 : 1, r = o * Math.sqrt(Math.max(0, n));
			this.cover(e, i - r, i + r);
		}
		return this;
	}
	add(e, t = 0) {
		for (let n = e.lo; n <= e.hi; n++) {
			let r = e.left[n];
			r !== void 0 && this.cover(n - ot, r + t, e.right[n] + t);
		}
		return this;
	}
	extent() {
		let e = Infinity, t = -Infinity;
		for (let n = this.lo; n <= this.hi; n++) {
			let r = this.left[n];
			r !== void 0 && (e = Math.min(e, r), t = Math.max(t, this.right[n]));
		}
		return e <= t ? {
			min: e,
			max: t
		} : null;
	}
};
function F(e, t, n, r = 1) {
	let i = -Infinity, a = Math.max(t.lo, e.lo - r), o = Math.min(t.hi, e.hi + r);
	for (let s = a; s <= o; s++) {
		let a = t.left[s];
		if (a !== void 0) for (let t = s - r; t <= s + r; t++) {
			let r = e.right[t];
			r !== void 0 && r + n - a > i && (i = r + n - a);
		}
	}
	return i;
}
function st(e, t) {
	let n = Math.min(e.x, ...t.map((e) => e.x)), r = Math.max(e.x, ...t.map((e) => e.x)), i = Math.max(e.y, ...t.map((e) => e.y)), a = (n) => {
		let r = i;
		for (let i of t) {
			let t = (i.x - e.x) / (n - e.x);
			t > 0 && (r = Math.min(r, e.y + (i.y - e.y) / t));
		}
		return Math.max(e.y, r);
	}, o = Math.min(r > e.x ? a(r) : i, n < e.x ? a(n) : i), s = [e];
	return r > e.x && s.push({
		x: r,
		y: o
	}), s.push({
		x: r,
		y: i
	}, {
		x: n,
		y: i
	}), n < e.x && s.push({
		x: n,
		y: o
	}), s;
}
function ct(e) {
	return e.isTriangle || e.children.length === 0;
}
function lt(e) {
	return e ? e.map((e) => e.text).join("") : "";
}
var ut = "\"Times New Roman\", \"Yu Mincho\", \"YuMincho\", \"Hiragino Mincho ProN\", serif", I = {
	fontSize: 16,
	rowHeight: 56,
	siblingGap: 24,
	minNodeWidth: 24,
	labelGap: 6,
	triangleHeight: 36,
	measureText: (e, t) => {
		let n = 0;
		for (let r of e) n += /[　-鿿＀-￯]/.test(r) ? t : t * .56;
		return n;
	},
	branchWidthPt: 1
};
function dt(e) {
	return (e ?? []).some((e) => e.script === "math");
}
function ft(e, t) {
	return e.space ? pt(e.space, t) : e.script === "math" && t.measureMath ? t.measureMath(e.text, e.display ?? !1, t.fontSize).widthPx : t.measureText(e.text, t.fontSize, t.font?.css);
}
function pt(e, t) {
	return e.word ? t.measureText(" ", t.fontSize, t.font?.css) : e.pt === void 0 ? (e.em ?? 0) * t.fontSize : l(e.pt);
}
function mt(e) {
	return (e ?? []).some((e) => e.space !== void 0 || e.lap !== void 0);
}
function L(e, t, n) {
	let r = e.map((e) => n && (e.script === "sub" || e.script === "sup") ? t.measureText(e.text, t.fontSize * .68, t.font?.css) : ft(e, t)), i = [], a = 0;
	for (let t = 0; t < e.length;) {
		let n = e[t].lap;
		if (n === void 0) {
			i.push(a), a += r[t++];
			continue;
		}
		let o = t;
		for (; o < e.length && e[o].lap === n;) o++;
		let s = r.slice(t, o).reduce((e, t) => e + t, 0), c = n === "right" ? a : a - s;
		for (; t < o; t++) i.push(c), c += r[t];
	}
	let o = a / 2;
	for (let e = 0; e < i.length; e++) i[e] -= o;
	let s = Math.abs(o), c = Math.abs(o);
	return i.forEach((e, t) => {
		s = Math.max(s, -e, -(e + r[t])), c = Math.max(c, e + r[t], e);
	}), {
		lefts: i,
		widths: r,
		left: s,
		right: c
	};
}
function R(e, t) {
	if (!mt(e)) {
		let n = ht(e, t);
		return {
			left: n / 2,
			right: n / 2
		};
	}
	let { left: n, right: r } = L(e, t, !1);
	return {
		left: n,
		right: r
	};
}
function ht(e, t) {
	return e.reduce((e, n) => e + ft(n, t), 0);
}
var gt = (e) => e.fontSize * .75;
function z(e, t) {
	if (!mt(e)) {
		let n = dt(e) ? ht(e, t) : t.measureText(lt(e), t.fontSize, t.font?.css), r = Math.max(t.minNodeWidth, n + gt(t)) / 2;
		return {
			left: r,
			right: r
		};
	}
	let { left: n, right: r } = L(e, t, !1), i = gt(t) / 2;
	return {
		left: Math.max(t.minNodeWidth / 2, n + i),
		right: Math.max(t.minNodeWidth / 2, r + i)
	};
}
function _t(e, t) {
	if (e.shared) return 2 * Math.max(...Object.values(z(e.shared.label, t)));
	if (e.label.length === 0) return 0;
	let { left: n, right: r } = z(e.label, t);
	return 2 * Math.max(n, r);
}
function vt(e, t) {
	let { left: n, right: r } = z(e.triangleYield ?? [], t);
	return 2 * Math.max(n, r);
}
function B(e, t) {
	if (!t.measureMath) return 0;
	let n = 0;
	for (let r of e.label) {
		if (r.script !== "math") continue;
		let e = t.measureMath(r.text, r.display ?? !1, t.fontSize).heightPx;
		e > n && (n = e);
	}
	return n;
}
var yt = .25, bt = .5;
function xt(e, t, n) {
	let { rowY: r, scaleY: i, opts: a } = n, o = r[e] * i;
	if (!t) return o;
	let s = Pt * a.fontSize;
	return o + s * i + St(s, r[e + 1] - r[e] - s, i);
}
function St(e, t, n) {
	if (e === 0 || n >= 1) return 0;
	let r = (t + e) * n - e / 3;
	return Math.max(e * n, Math.min(e, r)) - e * n;
}
function Ct(e, t = 1) {
	return St(e.drop ?? 0, e.rowBelow, t);
}
function wt(e, t) {
	return t && e.label.length === 0 && (e.children.length > 0 || e.isTriangle);
}
function Tt(e, t, n) {
	if (e.label.length === 0) return t;
	let r = t + n.fontSize + n.labelGap, i = B(e, n);
	return i > 0 ? Math.max(r, t + i + n.labelGap) : r;
}
function Et(e, t) {
	let n = t.fontSize, r = e.some((e) => e.script === "math") && t.measureMath ? Math.max(...e.filter((e) => e.script === "math").map((e) => t.measureMath(e.text, e.display ?? !1, n).heightPx)) : 0, i = e.some((e) => e.script === "sup") ? .1 * n : .25 * n, a = n * (e.some((e) => e.script === "sub") ? 1.45 : 1.25);
	return [r > 0 ? 0 : i, Math.max(a, r)];
}
function Dt(e, t) {
	let n = {
		text: new P(),
		line: new P()
	}, r = (e) => {
		Ot(e, t, n), e.children.forEach(r);
	};
	return r(e), n;
}
function Ot(e, t, { text: n, line: r }) {
	let { opts: i, rowY: a, scaleY: o, widen: s } = t;
	{
		let { node: c, localX: u, top: d } = e;
		if (c.shared) {
			let t = e.width / 2 * s, [r, a] = Et(c.shared.label, i);
			n.box(u - t, d + r, u + t, d + a);
			return;
		}
		if (c.label.length > 0) {
			let { left: e, right: t } = z(c.label, i), [r, a] = Et(c.label, i);
			n.box(u - e * s, d + r, u + t * s, d + a);
		} else r.box(u - .5 * s, d, u + .5 * s, d + 1);
		let f = Tt(c, d, i), p = Math.max((a[e.depth + 1] ?? a[e.depth] + i.rowHeight) * o, f + 4);
		if (c.isTriangle) {
			let e = vt(c, i) * s;
			r.polygon([
				{
					x: u,
					y: f
				},
				{
					x: u + e / 2,
					y: p
				},
				{
					x: u - e / 2,
					y: p
				}
			]);
			let [t, a] = Et(c.triangleYield ?? [], i);
			n.box(u - e / 2, p + t, u + e / 2, p + a);
		} else if (c.roof) {
			let t = Math.min(...e.children.map((e) => e.localX - Math.max(e.width, i.minNodeWidth) / 2 * s)), n = Math.max(...e.children.map((e) => e.localX + Math.max(e.width, i.minNodeWidth) / 2 * s));
			r.polygon([
				{
					x: u,
					y: f
				},
				{
					x: n,
					y: p
				},
				{
					x: t,
					y: p
				}
			]);
		} else e.children.forEach((e, t) => {
			let n = c.branchStyles?.[t];
			n?.lineType === "none" || e.node.shared || r.segment({
				x: u,
				y: f
			}, {
				x: e.localX,
				y: e.top
			}, l(n?.widthPt ?? i.branchWidthPt) / 2 * s);
		});
		for (let n of t.domains.get(c.path) ?? []) kt(e, n, t, r);
	}
}
function kt(e, t, n, r) {
	let { opts: i, rowY: a, scaleY: o, widen: s } = n, c = l(t.paddingPt), u = c * s, d = [], f = (e, t, n, r) => d.push({
		x: e - u,
		y: t - c
	}, {
		x: n + u,
		y: t - c
	}, {
		x: n + u,
		y: r + c
	}, {
		x: e - u,
		y: r + c
	}), p = (e) => {
		if (!e.node.shared) {
			if (e.node.label.length > 0) {
				let { left: t, right: n } = R(e.node.label, i), r = Math.max(e.top + i.fontSize * 1.25, e.top + B(e.node, i));
				f(e.localX - t * s, e.top + i.fontSize * .1, e.localX + n * s, r);
			} else d.push({
				x: e.localX,
				y: e.top - c
			});
			if (e.node.isTriangle) {
				let t = Tt(e.node, e.top, i), n = Math.max((a[e.depth + 1] ?? a[e.depth] + i.rowHeight) * o, t + 4), r = e.node.triangleYield ? n + i.fontSize * 1.25 : n;
				f(e.localX - e.width / 2 * s, n, e.localX + e.width / 2 * s, r);
			}
			e.children.forEach(p);
		}
	};
	if (p(e), t.shape === "hull") {
		let t = e.node.label.length > 0 ? e.top + i.fontSize * .1 - c - i.fontSize * .6 : e.top - c;
		r.polygon(st({
			x: e.localX,
			y: t
		}, d));
		return;
	}
	let m = Math.min(...d.map((e) => e.x)), h = Math.min(...d.map((e) => e.y)), g = Math.max(...d.map((e) => e.x)), _ = Math.max(...d.map((e) => e.y));
	if (t.shape === "square" || t.shape === "rounded") {
		r.box(m, h, g, _);
		return;
	}
	let v = (g - m) * (Math.SQRT2 - 1) / 2, y = (_ - h) * (Math.SQRT2 - 1) / 2;
	r.ellipse(m - v, h - y, g + v, _ + y);
}
function At(e, t, n) {
	let r = n.fontSize;
	return Math.max(F(e.text, t.text, n.siblingGap), F(e.text, t.line, yt * r), F(e.line, t.text, yt * r), F(e.line, t.line, bt * r));
}
function jt(e, t, n, r, i = e.path) {
	let { opts: a } = r, o = xt(t, wt(e, n), r), s = _t(e, a);
	if (e.isTriangle || ct(e)) {
		let n = {
			node: e,
			localX: 0,
			width: e.isTriangle ? Math.max(s, vt(e, a)) : s,
			top: o,
			depth: t,
			children: []
		};
		return {
			root: n,
			shape: Dt(n, r)
		};
	}
	let c = e.children.length - 1, l = e.children.map((n, a) => jt(n, t + 1, e.roof === !0, r, a === c ? i : n.path)), u = {
		text: new P(),
		line: new P()
	}, d = [];
	l.forEach((e, t) => {
		let n = t === 0 ? 0 : Math.max(d[t - 1], At(u, e.shape, a));
		d.push(n), u.text.add(e.shape.text, n), u.line.add(e.shape.line, n);
	});
	let f = e.children.filter((t, n) => e.branchStyles?.[n]?.lineType !== "none").length, p = d.length - 1;
	if (!e.roof && !wt(e, n) && f >= 2 && p > 0) {
		let e = l[0].root.top - o, t = (d[p] - d[0]) / 2;
		if (e > 0) {
			r.needed.set(i, [...r.needed.get(i) ?? [], t / e]);
			let n = Math.max(0, (r.slopes.get(i) ?? 0) * e - t) * 2;
			n > 0 && d.forEach((e, t) => d[t] += n * t / p);
		}
	}
	let m = l.map((e, t) => V(e.root, d[t])), h = (m[0].localX + m[p].localX) / 2, g = {
		node: e,
		localX: 0,
		width: s,
		top: o,
		depth: t,
		children: m.map((e) => V(e, -h))
	}, _ = Mt(g, a);
	if (_) return {
		root: _,
		shape: Dt(_, r)
	};
	let v = {
		text: new P(),
		line: new P()
	};
	return l.forEach((e, t) => {
		v.text.add(e.shape.text, d[t] - h), v.line.add(e.shape.line, d[t] - h);
	}), Ot(g, r, v), {
		root: g,
		shape: v
	};
}
function Mt(e, t) {
	let r = e.node.label.length > 0 ? t.rowHeight - t.fontSize - t.labelGap : t.rowHeight;
	if (r <= 0 || e.children.length < 2 || e.node.roof) return null;
	let i = !1, a = (e, o, s) => {
		let c = n(e.node), l = s * (r + o * t.rowHeight) - e.localX;
		return c < 0 ? l * s <= 0 ? e : (i = !0, V(e, l)) : {
			...e,
			children: e.children.map((e, t) => t === c ? a(e, o + 1, s) : e)
		};
	}, o = e.children.length - 1, s = e.children.map((e, t) => (t === 0 || t === o) && n(e.node) >= 0 ? a(e, 0, e.localX / r) : e);
	return i ? {
		...e,
		children: s
	} : null;
}
function V(e, t) {
	return {
		...e,
		localX: e.localX + t,
		children: e.children.map((e) => V(e, t))
	};
}
function Nt(e, t, n, r, i, a, o = !1) {
	let s = wt(e.node, o) ? Pt * r.fontSize : 0, c = i[t] + s, l = {
		node: e.node,
		x: e.localX + n,
		y: c,
		...s > 0 && { drop: s },
		width: e.width,
		depth: t,
		rowBelow: i[t + 1] - c,
		children: e.children.map((o) => Nt(o, t + 1, n, r, i, a, e.node.roof === !0))
	};
	return a.set(e.node.path, l), l;
}
var Pt = .6;
function Ft(e, t) {
	let n = [], r = 0;
	function i(e, a) {
		a > r && (r = a);
		let o = B(e, t);
		if (o > 0) {
			let r = o + t.labelGap + t.fontSize * (e.isTriangle ? 1 : .5);
			r > (n[a] ?? 0) && (n[a] = r);
		}
		for (let t of e.children) i(t, a + 1);
	}
	i(e, 0);
	let a = [0];
	for (let e = 1; e <= r + 1; e++) a[e] = a[e - 1] + Math.max(t.rowHeight, n[e - 1] ?? 0);
	return a;
}
function It(e, t = {}) {
	let n = {
		...I,
		...t
	}, r = /* @__PURE__ */ new Map();
	for (let t of e.domains ?? []) r.set(t.path, [...r.get(t.path) ?? [], t]);
	return e.rows ? Bt(e, e.rows, n, r) : Vt(e, n, r);
}
var Lt = 3, Rt = 2, zt = 2.5;
function Bt(e, t, n, r) {
	let i = e.children.map((e) => Vt(e, n, r)), a = Math.max(...t) + 1, o = Array.from({ length: a }, (e, r) => {
		let a = i.filter((e, n) => t[n] === r);
		return a.reduce((e, t) => e + t.width, 0) + Lt * n.fontSize * (a.length - 1);
	}), s = Math.max(...o), c = /* @__PURE__ */ new Map(), l = (e.sentence ? zt : Rt) * n.fontSize, u = 0, d = 0, f = [];
	for (let r = 0; r < a; r++) {
		let a = e.sentence ? 0 : (s - o[r]) / 2, p = 0;
		i.forEach((e, i) => {
			if (t[i] !== r) return;
			let o = (e) => {
				let t = {
					...e,
					x: e.x + a,
					y: e.y + u,
					children: e.children.map(o)
				};
				return c.set(e.node.path, t), t;
			};
			f[i] = o(e.root), a += e.width + Lt * n.fontSize, p = Math.max(p, e.height);
		}), d = u + p, u = d + l;
	}
	let p = f[0], m = {
		node: e,
		x: p.x,
		y: p.y,
		width: 0,
		depth: 0,
		rowBelow: 0,
		children: f
	};
	return c.set(e.path, m), {
		root: m,
		width: s,
		height: d,
		nodesByPath: c
	};
}
function Vt(e, t, n) {
	let r = Ft(e, t), i = {
		opts: t,
		rowY: r,
		scaleY: t.scaleY ?? 1,
		widen: 1 / Math.min(1, t.scaleX ?? 1),
		domains: n
	}, a = (t) => {
		let n = {
			...i,
			slopes: t,
			needed: /* @__PURE__ */ new Map()
		};
		return {
			...jt(e, 0, !1, n),
			needed: n.needed
		};
	}, o = /* @__PURE__ */ new Map(), s = a(o);
	for (let e = 0; e < 6; e++) {
		let e = /* @__PURE__ */ new Map();
		for (let [t, n] of s.needed) {
			let r = [...n].sort((e, t) => e - t), i = r.length - Math.max(1, Math.floor(r.length * .19999999999999996));
			i > 0 && e.set(t, Math.max(o.get(t) ?? 0, r[i - 1]));
		}
		let t = [...e].every(([e, t]) => Math.abs(t - (o.get(e) ?? 0)) < .02);
		if (o = e, s = a(o), t) break;
	}
	let { root: c, shape: l } = s, u = [l.text.extent(), l.line.extent()].filter((e) => e !== null), d = Math.min(...u.map((e) => e.min)), f = -d, p = /* @__PURE__ */ new Map(), m = Nt(c, 0, f, t, r, p), h = Math.max(...u.map((e) => e.max)) - d, g = 0;
	for (let e of p.values()) {
		let n = B(e.node, t), r = n > 0 ? e.y + n : e.y + t.fontSize, i = e.node.isTriangle ? Math.max(r + t.labelGap + t.triangleHeight, e.y + e.rowBelow) + t.fontSize * 1.3 : r + t.fontSize * .3;
		i > g && (g = i);
	}
	return {
		root: m,
		width: h,
		height: g,
		nodesByPath: p
	};
}
function Ht(e) {
	return e.op === "Q" ? [e.c, e.to] : e.op === "C" ? [
		e.c1,
		e.c2,
		e.to
	] : [e.to];
}
function H(e, t = 16) {
	let n = [], r;
	for (let i of e) {
		if (i.op === "M" || i.op === "L" || !r) {
			n.push(i.to), r = i.to;
			continue;
		}
		let e = r;
		for (let r = 1; r <= t; r++) {
			let a = r / t, o = 1 - a;
			n.push(i.op === "Q" ? {
				x: o * o * e.x + 2 * o * a * i.c.x + a * a * i.to.x,
				y: o * o * e.y + 2 * o * a * i.c.y + a * a * i.to.y
			} : {
				x: o * o * o * e.x + 3 * o * o * a * i.c1.x + 3 * o * a * a * i.c2.x + a * a * a * i.to.x,
				y: o * o * o * e.y + 3 * o * o * a * i.c1.y + 3 * o * a * a * i.c2.y + a * a * a * i.to.y
			});
		}
		r = i.to;
	}
	return n;
}
function Ut(e, t) {
	let n = e.v.x * t.v.y - e.v.y * t.v.x;
	if (Math.abs(n) < 1e-9) return;
	let r = ((t.p.x - e.p.x) * t.v.y - (t.p.y - e.p.y) * t.v.x) / n;
	return {
		x: e.p.x + r * e.v.x,
		y: e.p.y + r * e.v.y
	};
}
function U(e, t) {
	if (Math.abs(e.v.y) < 1e-9) return {
		x: e.p.x,
		y: t
	};
	let n = (t - e.p.y) / e.v.y;
	return {
		x: e.p.x + n * e.v.x,
		y: t
	};
}
function Wt(e, t) {
	let n = Math.hypot(e.x, e.y) || 1, r = {
		x: e.y / n,
		y: -e.x / n
	}, i = {
		x: -r.x,
		y: -r.y
	}, a = (e, t, n, a) => Math.abs(r[e]) > 1e-6 && r ? Math.sign(r[e]) === t ? r : i : Math.sign(r[n]) === a ? r : i;
	switch (t) {
		case "above": return a("y", -1, "x", -1);
		case "below": return a("y", 1, "x", 1);
		case "left": return a("x", -1, "y", -1);
		case "right": return a("x", 1, "y", 1);
	}
}
function Gt(e, t, n) {
	let r = {
		x: e[1].x - e[0].x,
		y: e[1].y - e[0].y
	}, i = Wt(r, n), a = r.x * i.y - r.y * i.x > 0;
	return e.map((n, r) => {
		let i = e[Math.max(0, r - 1)], o = e[Math.min(e.length - 1, r + 1)], s = Math.hypot(o.x - i.x, o.y - i.y) || 1, c = {
			x: (o.x - i.x) / s,
			y: (o.y - i.y) / s
		}, l = a ? {
			x: -c.y,
			y: c.x
		} : {
			x: c.y,
			y: -c.x
		};
		return {
			x: n.x + l.x * t,
			y: n.y + l.y * t
		};
	});
}
function Kt(e, t = {}, n = {}, r = 1, i = 1, a) {
	let o = {
		...I,
		...t
	}, s = e.root.node.paths ?? [];
	if (s.length === 0) return [];
	let c = (e) => q(e, n, r, i), u = (e) => (a ?? ((e, t) => Un(e, t, o)))(e, c(e).y), d = (e) => e.node.label.length > 0, f = (e) => Math.max(0, e.width / 2 - o.fontSize * .375), p = /* @__PURE__ */ new Map(), m = (e) => p.set(e.node, [...p.get(e.node) ?? [], e]), h = s.map((t) => {
		let n = t.toPath.startsWith(`${t.fromPath}-`), r = n ? t.fromPath : t.toPath, i = n ? t.toPath : t.fromPath, a = [];
		for (let t = r;;) {
			let n = e.nodesByPath.get(t);
			if (!n || (a.push(n), t === i)) break;
			let r = i.slice(t.length + 1).split("-")[0];
			t = `${t}-${r}`;
		}
		let s = l(t.offsetPt), p = a[a.length - 1], h = p?.node.shared ? e.nodesByPath.get(p.node.shared.path) : void 0, g = h ?? p, _, v = [];
		for (let n = 0; n + 1 < a.length; n++) {
			let r = {
				x: c(a[n]).x,
				y: u(a[n])
			}, i = c(a[n + 1]);
			if (h && n + 2 === a.length) {
				i = c(h);
				let l = h.node.path.startsWith(`${a[n].node.path}-`), u = Jn(r, i, c(p), l, Yn(e, c, o.fontSize), o.fontSize);
				if (u.some((e) => e.op === "C")) {
					_ = Gt(H(u, 32), s, t.side);
					let e = {
						x: _[1].x - _[0].x,
						y: _[1].y - _[0].y
					};
					v.push({
						p: _[0],
						v: e
					});
					continue;
				}
			}
			let l = {
				x: i.x - r.x,
				y: i.y - r.y
			}, d = Wt(l, t.side);
			v.push({
				p: {
					x: r.x + d.x * s,
					y: r.y + d.y * s
				},
				v: l
			});
		}
		let y = [];
		if (v.length === 0) return {
			spec: t,
			runs: y,
			widthPx: l(t.widthPt ?? o.branchWidthPt)
		};
		let b = [U(v[0], u(a[0]))], x = Math.max(6 * s, s + 12);
		for (let e = 1; e < a.length - 1; e++) {
			let t = a[e], n = c(t).y;
			if (d(t)) {
				b.push(U(v[e - 1], n)), y.push(b);
				let r = U(v[e], u(t));
				if (h && !_ && e + 2 === a.length) {
					let n = v[e], i = ((n.v.y >= 0 ? u(t) : c(t).y) - n.p.y) / n.v.y, a = c(t).x + Math.sign(n.v.x) * f(t), o = Math.abs(n.v.x) < 1e-9 ? Infinity : (a - n.p.x) / n.v.x, s = Math.max(Math.min(i, o), 0);
					r = {
						x: n.p.x + n.v.x * s,
						y: n.p.y + n.v.y * s
					};
				}
				b = [r];
				continue;
			}
			let r = Ut(v[e - 1], v[e]);
			if (r && Math.hypot(r.x - c(t).x, r.y - n) <= x) b.push(r);
			else {
				let t = U(v[e - 1], n), r = U(v[e], n);
				b.push(t), Math.hypot(r.x - t.x, r.y - t.y) > 1e-6 && b.push(r);
			}
		}
		let S = v[v.length - 1];
		if (_) {
			let e = b[b.length - 1], t = S.v, n = (e) => (e.x - _[0].x) * t.x + (e.y - _[0].y) * t.y, r = 1;
			for (; r < _.length - 1 && n(_[r]) <= n(e);) r++;
			b.push(..._.slice(r));
			let [i, a] = _.slice(-2);
			S = {
				p: a,
				v: {
					x: a.x - i.x,
					y: a.y - i.y
				}
			};
		} else if (h) {
			let e = c(h), n = ((S.v.y >= 0 ? e.y : u(h)) - S.p.y) / S.v.y, r = e.x - Math.sign(S.v.x) * f(h), i = Math.abs(S.v.x) < 1e-9 ? -Infinity : (r - S.p.x) / S.v.x, a = Wt(S.v, t.side), o = S.v.x ** 2 + S.v.y ** 2, l = ((e.x + a.x * s - S.p.x) * S.v.x + (e.y + a.y * s - S.p.y) * S.v.y) / o, d = Math.min(Math.max(n, i), l);
			b.push({
				x: S.p.x + S.v.x * d,
				y: S.p.y + S.v.y * d
			});
		} else b.push(U(S, c(g).y));
		y.push(b);
		let C = y[0], w = y[y.length - 1];
		return m({
			node: a[0],
			line: v[0],
			run: C,
			index: 0
		}), m({
			node: g,
			line: S,
			run: w,
			index: w.length - 1
		}), {
			spec: t,
			runs: y,
			widthPx: l(t.widthPt ?? o.branchWidthPt)
		};
	});
	for (let [e, t] of p) {
		if (t.length !== 2 || d(e)) continue;
		let [n, r] = t, i = Ut(n.line, r.line), a = Math.max(...h.filter((e) => e.runs.includes(n.run) || e.runs.includes(r.run)).map((e) => l(e.spec.offsetPt)));
		!i || Math.hypot(i.x - c(e).x, i.y - c(e).y) > Math.max(6 * a, a + 12) || (n.run[n.index] = i, r.run[r.index] = i);
	}
	for (let e of h) {
		e.spec.toPath.startsWith(`${e.spec.fromPath}-`) || (e.runs = e.runs.reverse().map((e) => [...e].reverse()));
		let t = e.runs[0], n = e.runs[e.runs.length - 1];
		t && Xt(t, 0, 1, Yt(e.spec.headFrom, e.widthPx)), n && Xt(n, n.length - 1, -1, Yt(e.spec.headTo, e.widthPx));
	}
	return h;
}
function W(e) {
	return 2 * e + 8 / 3;
}
function qt(e) {
	return e === "circle" || e === "square" || e === "diamond";
}
function Jt(e, t) {
	let n = W(t);
	return (e === "circle" ? .7 : e === "square" ? .62 : .9) * n / 2;
}
function Yt(e, t) {
	return e === "none" ? 0 : (qt(e) ? Jt(e, t) : .2 * W(t)) + 1;
}
function Xt(e, t, n, r) {
	let i = e[t], a = e[t + n];
	if (!a || r <= 0) return;
	let o = Math.hypot(a.x - i.x, a.y - i.y);
	if (o < r && e.length > 2) {
		e.splice(t, 1), Xt(e, n === 1 ? t : t - 1, n, r - o);
		return;
	}
	o <= r * 2 || (e[t] = {
		x: i.x + (a.x - i.x) * r / o,
		y: i.y + (a.y - i.y) * r / o
	});
}
function Zt(e, t, n) {
	let r = [{
		op: "M",
		to: e[0]
	}];
	if (!t) {
		for (let t of e.slice(1)) r.push({
			op: "L",
			to: t
		});
		return r;
	}
	let i = Math.max(1.5, n * 1.2), a = Math.max(3, n * 2 + 2);
	for (let t = 1; t < e.length; t++) {
		let n = e[t - 1], o = e[t], s = Math.hypot(o.x - n.x, o.y - n.y), c = (o.x - n.x) / (s || 1), l = (o.y - n.y) / (s || 1), u = Math.min(a / 2, s / 4), d = (e, t) => ({
			x: n.x + c * e - l * t,
			y: n.y + l * e + c * t
		}), f = Math.max(1, Math.round((s - 2 * u) / a)), p = (s - 2 * u) / f;
		r.push({
			op: "L",
			to: d(u, 0)
		});
		for (let e = 0; e < f; e++) {
			let t = u + e * p;
			r.push({
				op: "Q",
				c: d(t + p / 2, (e % 2 == 0 ? 2 : -2) * i),
				to: d(t + p, 0)
			});
		}
		r.push({
			op: "L",
			to: o
		});
	}
	return r;
}
function Qt(e) {
	return e.map((e) => `${e.op} ${Ht(e).map((e) => `${e.x},${e.y}`).join(" ")}`).join(" ");
}
function $t(e, t, n) {
	let r = 1 - n;
	switch (t.op) {
		case "M": return t.to;
		case "L": return {
			x: r * e.x + n * t.to.x,
			y: r * e.y + n * t.to.y
		};
		case "Q": return {
			x: r * r * e.x + 2 * r * n * t.c.x + n * n * t.to.x,
			y: r * r * e.y + 2 * r * n * t.c.y + n * n * t.to.y
		};
		case "C": return {
			x: r * r * r * e.x + 3 * r * r * n * t.c1.x + 3 * r * n * n * t.c2.x + n * n * n * t.to.x,
			y: r * r * r * e.y + 3 * r * r * n * t.c1.y + 3 * r * n * n * t.c2.y + n * n * n * t.to.y
		};
	}
}
var G = (e, t, n) => ({
	x: e.x + (t.x - e.x) * n,
	y: e.y + (t.y - e.y) * n
});
function en(e, t, n, r) {
	let i = (e, t, n) => {
		if (t.op === "L" || t.op === "M") return {
			op: t.op,
			to: G(e, t.to, n)
		};
		if (t.op === "Q") {
			let r = G(e, t.c, n);
			return {
				op: "Q",
				c: r,
				to: G(r, G(t.c, t.to, n), n)
			};
		}
		let r = G(e, t.c1, n), i = G(t.c1, t.c2, n), a = G(t.c2, t.to, n), o = G(r, i, n);
		return {
			op: "C",
			c1: r,
			c2: o,
			to: G(o, G(i, a, n), n)
		};
	}, a = (e, t) => {
		if (e.op === "L" || e.op === "M") return {
			op: e.op,
			to: e.to
		};
		if (e.op === "Q") return {
			op: "Q",
			c: G(e.c, e.to, t),
			to: e.to
		};
		let n = G(e.c1, e.c2, t), r = G(e.c2, e.to, t);
		return {
			op: "C",
			c1: G(n, r, t),
			c2: r,
			to: e.to
		};
	}, o = i(e, t, r);
	return n <= 0 ? o : a(o, n / r);
}
function tn(e) {
	let t = [], n = 0;
	for (let r of e) {
		let e = r[0].to;
		for (let i of r.slice(1)) {
			let r = i.op === "L" ? Math.max(1, Math.ceil(Math.hypot(i.to.x - e.x, i.to.y - e.y) / 4)) : 24, a = e;
			for (let o = 1; o <= r; o++) {
				let s = $t(e, i, o / r), c = Math.hypot(s.x - a.x, s.y - a.y);
				n += c, t.push({
					p: s,
					s: n,
					tangent: {
						x: (s.x - a.x) / (c || 1),
						y: (s.y - a.y) / (c || 1)
					}
				}), a = s;
			}
			e = i.to;
		}
	}
	return t;
}
function nn(e, t, n, r, i) {
	if (t.length === 0) return;
	let a = e.map((e) => tn([e])).reduce((e, t) => (t.at(-1)?.s ?? 0) > (e.at(-1)?.s ?? 0) ? t : e, []), o = i ? tn(e) : a;
	if (o.length === 0) return;
	let s = o[o.length - 1].s, c = o.find((e) => e.s >= s / 2) ?? o[o.length - 1];
	i && (c = o.reduce((e, t) => Math.hypot(t.p.x - i.x, t.p.y - i.y) < Math.hypot(e.p.x - i.x, e.p.y - i.y) ? t : e));
	let l = R(t, r), u = l.left + l.right, d = rn(t, r), f = i ?? c.p;
	if (n !== "on") {
		let e = {
			x: c.tangent.y,
			y: -c.tangent.x
		};
		(Math.abs(e.y) > 1e-6 ? e.y < 0 : e.x < 0) != (n === "above") && (e = {
			x: -e.x,
			y: -e.y
		});
		let t = Math.abs(e.x) * (u / 2) + Math.abs(e.y) * (d / 2) + 3;
		f = {
			x: f.x + e.x * t,
			y: f.y + e.y * t
		};
	}
	return {
		segments: t,
		center: f,
		box: {
			x: f.x - u / 2,
			y: f.y - d / 2,
			w: u,
			h: d
		},
		baselineY: f.y + r.fontSize * .35
	};
}
function rn(e, t) {
	return Math.max(t.fontSize * 1.1, B({
		path: "",
		label: e,
		children: [],
		isTriangle: !1
	}, t));
}
function an(e, t) {
	let n = t.x - 3, r = t.y - 3, i = t.x + t.w + 3, a = t.y + t.h + 3, o = (e) => e.x > n && e.x < i && e.y > r && e.y < a, s = [];
	for (let t of e) {
		let e = null, n = t[0].to;
		o(n) || (e = [{
			op: "M",
			to: n
		}]);
		for (let r of t.slice(1)) {
			let t = [0], i = o(n);
			for (let e = 1; e <= 48; e++) {
				let a = e / 48;
				if (o($t(n, r, a)) !== i) {
					let s = (e - 1) / 48, c = a;
					for (let e = 0; e < 20; e++) {
						let e = (s + c) / 2;
						o($t(n, r, e)) === i ? s = e : c = e;
					}
					t.push((s + c) / 2), i = !i;
				}
			}
			t.push(1);
			let a = o(n);
			for (let i = 0; i + 1 < t.length; i++) {
				if (a) e &&= (s.push(e), null);
				else {
					let a = en(n, r, t[i], t[i + 1]);
					e ||= [{
						op: "M",
						to: $t(n, r, t[i])
					}], e.push(a);
				}
				a = !a;
			}
			n = r.to;
		}
		e && e.length > 1 && s.push(e);
	}
	return s;
}
function on(e) {
	return [{
		x: e.box.x,
		y: e.box.y
	}, {
		x: e.box.x + e.box.w,
		y: e.box.y + e.box.h
	}];
}
function sn(e, t, n, r) {
	if (!t) return { runs: e };
	let i = nn(e, t.segments, t.position, n, r);
	return i ? {
		runs: t.position === "on" ? an(e, i.box) : e,
		label: i
	} : { runs: e };
}
function cn(e, t, n, r, i, a) {
	let o = [], s = (e, t, n, r) => o.push({
		x: e - a,
		y: t - a
	}, {
		x: n + a,
		y: t - a
	}, {
		x: n + a,
		y: r + a
	}, {
		x: e - a,
		y: r + a
	}), c = (e) => {
		if (e.node.shared) return;
		let l = q(e, n, r, i);
		if (e.node.label.length > 0) {
			let n = J(l.y, t, !0), { left: r, right: i } = R(e.node.label, t), a = Math.max(n.labelY + t.fontSize * .25, l.y + B(e.node, t));
			s(l.x - r, l.y + t.fontSize * .1, l.x + i, a);
		} else o.push({
			x: l.x,
			y: l.y - a
		});
		if (e.node.isTriangle) {
			let n = Y(e, l.y, t, i), r = e.node.triangleYield ? n.yieldTextY + t.fontSize * .25 : n.baseY;
			s(l.x - e.width / 2, n.baseY, l.x + e.width / 2, r);
		}
		e.children.forEach(c);
	};
	return c(e), o;
}
function ln(e, t = {}, n = {}, r = 1, i = 1) {
	let a = {
		...I,
		...t
	};
	return (e.root.node.domains ?? []).flatMap((t) => {
		let o = e.nodesByPath.get(t.path);
		if (!o) return [];
		let s = cn(o, a, n, r, i, l(t.paddingPt));
		if (t.shape === "hull") {
			let e = q(o, n, r, i), c = l(t.paddingPt), u = o.node.label.length > 0 ? e.y + a.fontSize * .1 - c - a.fontSize * .6 : e.y - c;
			return [{
				spec: t,
				kind: "polygon",
				points: st({
					x: e.x,
					y: u
				}, s)
			}];
		}
		let c = Math.min(...s.map((e) => e.x)), u = Math.min(...s.map((e) => e.y)), d = Math.max(...s.map((e) => e.x)), f = Math.max(...s.map((e) => e.y));
		if (t.shape === "square") return [{
			spec: t,
			kind: "rect",
			box: {
				x: c,
				y: u,
				w: d - c,
				h: f - u
			}
		}];
		if (t.shape === "rounded") {
			let e = {
				x: c,
				y: u,
				w: d - c,
				h: f - u
			};
			return [{
				spec: t,
				kind: "rect",
				box: e,
				radius: Math.min(un * a.fontSize, e.w / 2, e.h / 2)
			}];
		}
		let p = (d - c) * Math.SQRT2, m = (f - u) * Math.SQRT2;
		return [{
			spec: t,
			kind: "ellipse",
			box: {
				x: (c + d - p) / 2,
				y: (u + f - m) / 2,
				w: p,
				h: m
			}
		}];
	});
}
var un = .5;
function dn(e) {
	return e.kind === "polygon" ? e.points : [{
		x: e.box.x,
		y: e.box.y
	}, {
		x: e.box.x + e.box.w,
		y: e.box.y + e.box.h
	}];
}
function fn(e, t, n, r, i, a, o = 1, s = 1) {
	let c = r.fontSize, l = e.map((e) => {
		let l = p(e.tag, i, r.branchWidthPt), u = l.side === "above" ? -1 : 1, d = (i) => {
			let l = i === "from" ? e.fromPath : e.toPath, d = i === "from" ? e.fromAnchor : e.toAnchor, f = (i === "from" ? e.fromOccurrence : e.toOccurrence) ?? 0, p = d === void 0 ? void 0 : Dr(l, d, t, n, r, o, s, f), m = t.nodesByPath.get(l), h = m ? {
				x: m.x * o,
				baseline: m.y * s + c,
				sub: !1,
				sup: !1
			} : {
				x: 0,
				baseline: c,
				sub: !1,
				sup: !1
			}, g = p ?? h, _ = a[Or(e.id, i)], v = g.x + (_?.dx ?? 0) * o, y = g.baseline + (_?.dy ?? 0) * s, b = u > 0 ? _n * c + (g.sub ? vn * c : 0) + gn * c : yn * c + (g.sup ? bn * c : 0) - gn * c;
			return {
				x: v,
				middle: y - gn * c,
				out: b
			};
		};
		return {
			connector: e,
			style: l,
			sign: u,
			from: d("from"),
			to: d("to")
		};
	}), u = l.map(({ style: e, sign: t, from: n, to: i }) => {
		let a = Math.max(n.out, i.out), o = e.label, s = o ? rn(o.segments, r) : 0, l = o ? o.position === "on" ? s / 2 + 3 : o.position === (t > 0 ? "below" : "above") ? 0 : s + 6 : 0, u = a + Math.max(wn * c, l);
		if (e.shape !== "curve") return {
			depth: Math.max(a + Tn * c, u),
			chord: 0,
			least: u
		};
		let d = Cn * (Math.abs(i.x - n.x) / 2), f = Math.min(d, a + Sn * xn * c);
		return f >= u ? {
			depth: f,
			chord: 0,
			least: u
		} : l === 0 ? {
			depth: a + d,
			chord: a,
			least: a + 1
		} : {
			depth: u,
			chord: 0,
			least: u
		};
	}), d = u.map((e) => e.depth), f = l.map((e, t) => t).sort((e, t) => Math.abs(l[e].to.x - l[e].from.x) - Math.abs(l[t].to.x - l[t].from.x)), m = (e) => [Math.min(l[e].from.x, l[e].to.x), Math.max(l[e].from.x, l[e].to.x)], h = [];
	for (let e of f) {
		let [t, n] = m(e);
		for (let r of h) {
			let [i, a] = m(r);
			l[r].connector.fromPath === l[e].connector.fromPath && l[r].sign === l[e].sign && Math.min(n, a) - Math.max(t, i) > 0 && (d[e] = Math.max(d[e], d[r] + En * c));
		}
		h.push(e);
	}
	return l.map(({ connector: e, style: t, sign: n, from: r, to: i }, o) => {
		let l = t.shape !== "curve", f = l ? e.id : kr(e.id), p = a[f]?.dy ?? 0, m = (r.middle + i.middle) / 2, h = Math.max(r.out, i.out), { chord: g, least: _ } = u[o], v = Math.max(_, d[o] + n * p * s);
		if (l) {
			let a = {
				x: r.x,
				y: r.middle + n * r.out
			}, o = {
				x: i.x,
				y: i.middle + n * i.out
			}, s = {
				x: (r.x + i.x) / 2,
				y: m + n * v
			};
			return {
				connector: e,
				from: a,
				to: o,
				style: t,
				route: {
					shape: "square",
					bend: s,
					handle: s,
					handleKey: f,
					...t.shape === "rounded" && { rounded: Dn * c }
				}
			};
		}
		let y = g === 0 && pn(r.x, i.x, m, v, h, n, c) || On(r.x, i.x, m + n * g, v - g, h - g, n), b = {
			shape: "arc",
			commands: y.commands,
			handle: y.bottom,
			handleKey: f
		};
		return {
			connector: e,
			from: y.from,
			to: y.to,
			style: t,
			route: b
		};
	});
}
function pn(e, t, n, r, i, a, o) {
	let s = Math.abs(t - e) / 2, c = i + Sn * xn * o, l = c / Cn;
	if (s <= l) return;
	let u = (l * l + c * c) / (2 * c), d = Math.asin(Math.min(1, (i + u - c) / u)), f = Math.PI / 2 - d, p = l - u * Math.cos(d), m = Math.min(1, (s - l) / ((hn - 1) * l)) ** 2, h = f + Math.max(0, mn * Math.PI / 180 - f) * m, g = p * Math.tan(f) / Math.tan(h);
	return kn(e, t, n + a * i, s - g, r - i, Math.tan(h), a);
}
var mn = 75, hn = 4, gn = .3, _n = .22, vn = .28, yn = .85, bn = .3, xn = 1.2, Sn = 1.25, K = Math.tan(45 * Math.PI / 180), Cn = (Math.sqrt(1 + K * K) - 1) / K, wn = .3, Tn = .6, En = .45, Dn = .3;
function On(e, t, n, r, i, a) {
	let o = Math.max(1, Math.abs(t - e) / 2), s = (e + t) / 2, c, l, u;
	if (r <= Cn * o) c = r * r / (K * o - 2 * r), u = c + r, l = Math.sqrt(u * u * o / (K * c));
	else {
		let e = (o * o + r * r) / (2 * r);
		c = e - r, l = u = e;
	}
	return An(e, t, s, n, l, u, c, i, a);
}
function kn(e, t, n, r, i, a, o) {
	if (!(r > 0 && i > 0) || a * r <= 2.02 * i) return;
	let s = i * (a * r - i) / (a * r - 2 * i), c = r * s / Math.sqrt(2 * s * i - i * i);
	return An(e, t, (e + t) / 2, n, c, s, s - i, 0, o);
}
function An(e, t, n, r, i, a, o, s, c) {
	let l = (e) => ({
		x: n + i * Math.cos(e),
		y: r + c * (-o + a * Math.sin(e))
	}), u = (e) => ({
		x: -i * Math.sin(e),
		y: c * a * Math.cos(e)
	}), d = Math.asin(Math.min(1, Math.max(-1, (s + o) / a))), f = Math.PI - d, [p, m] = e <= t ? [f, d] : [d, f], h = Math.max(1, Math.ceil(Math.abs(m - p) / (Math.PI / 2))), g = [{
		op: "M",
		to: l(p)
	}];
	for (let e = 0; e < h; e++) {
		let t = p + (m - p) * e / h, n = p + (m - p) * (e + 1) / h, r = 4 / 3 * Math.tan((n - t) / 4), i = l(t), a = l(n), o = u(t), s = u(n);
		g.push({
			op: "C",
			c1: {
				x: i.x + r * o.x,
				y: i.y + r * o.y
			},
			c2: {
				x: a.x - r * s.x,
				y: a.y - r * s.y
			},
			to: a
		});
	}
	return {
		commands: g,
		from: l(p),
		to: l(m),
		bottom: l(Math.PI / 2)
	};
}
function jn(e) {
	return e * 2 / 2;
}
function Mn(e, t) {
	let n = [];
	for (let t of e) {
		let e = n[n.length - 1];
		(!e || Math.hypot(t.x - e.x, t.y - e.y) > 1e-6) && n.push(t);
	}
	return t && n.length > 2 && Math.hypot(n[0].x - n[n.length - 1].x, n[0].y - n[n.length - 1].y) <= 1e-6 && n.pop(), n;
}
function Nn(e, t, n) {
	let r = Mn(e, n), i = r.length;
	if (i < 2) return r;
	let a = (e, t) => {
		let n = Math.hypot(t.x - e.x, t.y - e.y);
		return {
			x: (t.y - e.y) / n,
			y: -(t.x - e.x) / n
		};
	}, o = [];
	for (let e = 0; e < i; e++) {
		let s = e > 0 ? r[e - 1] : n ? r[i - 1] : void 0, c = e < i - 1 ? r[e + 1] : n ? r[0] : void 0, l = s && a(s, r[e]), u = c && a(r[e], c);
		if (!l || !u) {
			let n = l ?? u;
			o.push({
				x: r[e].x + n.x * t,
				y: r[e].y + n.y * t
			});
			continue;
		}
		let d = {
			x: l.x + u.x,
			y: l.y + u.y
		}, f = Math.hypot(d.x, d.y), p = f / 2;
		if (p < .26) {
			o.push({
				x: r[e].x + l.x * t,
				y: r[e].y + l.y * t
			}, {
				x: r[e].x + u.x * t,
				y: r[e].y + u.y * t
			});
			continue;
		}
		let m = t / (p * f);
		o.push({
			x: r[e].x + d.x * m,
			y: r[e].y + d.y * m
		});
	}
	return o;
}
function Pn(e, t, n) {
	let r = jn(t);
	return [Nn(e, r, n), Nn(e, -r, n)];
}
function Fn(e, t, n = !1) {
	return Pn(e, t, n).map((e) => zn(e, n)).join(" ");
}
function In(e, t) {
	let n = W(t);
	return e === "arrow" ? .75 * n : e === "wedge" ? .5 * n : 0;
}
function Ln(e, t, n) {
	let r = e.slice(1).map((t, n) => Math.hypot(t.x - e[n].x, t.y - e[n].y)), i = r.reduce((e, t) => e + t, 0);
	if (t + n >= i * .9 || t <= 0 && n <= 0) return e;
	let a = (t) => {
		let n = 0;
		for (; n < r.length - 1 && t > r[n];) t -= r[n++];
		let i = r[n] > 0 ? Math.min(1, t / r[n]) : 0;
		return {
			i: n,
			p: {
				x: e[n].x + (e[n + 1].x - e[n].x) * i,
				y: e[n].y + (e[n + 1].y - e[n].y) * i
			}
		};
	}, o = a(t), s = a(i - n);
	return [
		o.p,
		...e.slice(o.i + 1, s.i + 1),
		s.p
	];
}
function Rn(e, t, n = "none", r = "none") {
	return Pn(Ln(H(e, 24), In(n, t), In(r, t)), t, !1);
}
function zn(e, t = !1) {
	return e.map((e, t) => `${t === 0 ? "M" : "L"} ${Bn(e.x)},${Bn(e.y)}`).join(" ") + (t ? " Z" : "");
}
var Bn = (e) => Math.round(e * 1e3) / 1e3;
function Vn(e, t = 0) {
	let n = Math.min(t, e.w / 2, e.h / 2);
	if (n <= 0) return [
		{
			x: e.x,
			y: e.y
		},
		{
			x: e.x + e.w,
			y: e.y
		},
		{
			x: e.x + e.w,
			y: e.y + e.h
		},
		{
			x: e.x,
			y: e.y + e.h
		}
	];
	let r = (e, t, r) => Array.from({ length: 7 }, (i, a) => {
		let o = r + a * Math.PI / 12;
		return {
			x: e + n * Math.cos(o),
			y: t + n * Math.sin(o)
		};
	});
	return [
		...r(e.x + n, e.y + n, Math.PI),
		...r(e.x + e.w - n, e.y + n, -Math.PI / 2),
		...r(e.x + e.w - n, e.y + e.h - n, 0),
		...r(e.x + n, e.y + e.h - n, Math.PI / 2)
	];
}
function Hn(e) {
	let t = e.x + e.w / 2, n = e.y + e.h / 2;
	return Array.from({ length: 72 }, (r, i) => ({
		x: t + e.w / 2 * Math.cos(i * Math.PI / 36),
		y: n + e.h / 2 * Math.sin(i * Math.PI / 36)
	}));
}
function q(e, t, n = 1, r = 1) {
	let i = t[e.node.path];
	return {
		x: (e.x + (i?.dx ?? 0)) * n,
		y: (e.y + (i?.dy ?? 0)) * r + Ct(e, r)
	};
}
function J(e, t, n = !0) {
	let r = n ? e + t.fontSize : e;
	return {
		topY: e,
		labelY: r,
		childEdgeY: n ? r + t.labelGap : e
	};
}
function Un(e, t, n) {
	let { childEdgeY: r } = J(t, n, e.node.label.length > 0), i = B(e.node, n);
	return i > 0 ? Math.max(r, t + i + n.labelGap) : r;
}
function Y(e, t, n, r = 1) {
	let i = Un(e, t, n), a = Math.max(t + e.rowBelow * r - Ct(e, r), i + Gn);
	return {
		apexY: i,
		baseY: a,
		yieldTextY: a + n.fontSize
	};
}
function Wn(e, t, n, r = 1, i = 1, a) {
	let o = q(e, t, r, i), s = Y(e, o.y, n, i), c = Infinity, l = -Infinity;
	for (let a of e.children) {
		let e = q(a, t, r, i).x, o = Math.max(a.width, n.minNodeWidth) / 2;
		c = Math.min(c, e - o), l = Math.max(l, e + o);
	}
	return e.children.length === 0 && (c = l = o.x), {
		apex: {
			x: o.x,
			y: a ?? s.apexY
		},
		left: {
			x: c,
			y: s.baseY
		},
		right: {
			x: l,
			y: s.baseY
		}
	};
}
var Gn = 4;
function Kn(e, t, n) {
	return r(e.root, n.branchWidthPt, (e) => e in t);
}
function qn(e, t, n, r = 1, a = 1, o = (e, t) => Un(e, t, n)) {
	return i(e.root, e.nodesByPath, n.branchWidthPt).map((i) => {
		let s = q(i.from, t, r, a), c = {
			x: s.x,
			y: o(i.from, s.y)
		}, l = q(i.to, t, r, a), u = q(i.slot, t, r, a), d = Yn(e, (e) => q(e, t, r, a), n.fontSize);
		return {
			...i,
			commands: Jn(c, l, u, i.around, d, n.fontSize)
		};
	});
}
function Jn(e, t, n, r, i, a = 16) {
	if (t.y < e.y) return Xn(e, t, n, i, a);
	if (!r) return [{
		op: "M",
		to: e
	}, {
		op: "L",
		to: t
	}];
	let o = Math.sign(n.x - e.x);
	Math.abs(n.x - e.x) < 1 && (o = t.x >= e.x ? -1 : 1);
	let s = Math.max(1, t.y - e.y), c = Math.max(.2, Math.abs(n.x - e.x) / Math.max(1, n.y - e.y)), l = {
		x: e.x + o * c * s * nr,
		y: t.y
	}, u = {
		x: -o,
		y: rr
	}, d = Math.abs(t.x - l.x) * .5, f = {
		x: t.x - u.x * d,
		y: t.y - u.y * d
	};
	return [{
		op: "M",
		to: e
	}, {
		op: "C",
		c1: l,
		c2: f,
		to: t
	}];
}
function Yn(e, t, n) {
	return (r, i, a) => {
		let o = -Infinity;
		for (let s of e.nodesByPath.values()) {
			if (s.node.rows || s.node.shared || s.node.label.length === 0) continue;
			let e = t(s);
			e.y > i || e.y + n * 1.3 < r || (o = Math.max(o, a * e.x + s.width / 2));
		}
		return a * o;
	};
}
function Xn(e, t, n, r, i) {
	let a = i, o = Math.sign(t.x - e.x);
	o === 0 && (o = n.x > e.x ? -1 : 1);
	let s = {
		x: n.x - e.x,
		y: Math.max(1, n.y - e.y)
	}, c = Math.hypot(s.x, s.y), l = {
		x: s.x / c,
		y: s.y / c
	}, u = Math.max(n.y, e.y) + Zn * a, d = $n * a, f = (r ? r(t.y - d - a, u, o) : Math.max(e.x * o, t.x * o) * o) + o * Qn * a, p = (8 * u - e.y - e.y) / 6, m = (p - e.y) / Math.max(l.y, .2), h = {
		x: f,
		y: e.y
	}, g = {
		x: f,
		y: Math.min(e.y, t.y + $n * a * .5)
	}, _ = [{
		op: "M",
		to: e
	}, {
		op: "C",
		c1: {
			x: e.x + l.x * m,
			y: e.y + l.y * m
		},
		c2: {
			x: f,
			y: p
		},
		to: h
	}];
	g.y < h.y && _.push({
		op: "L",
		to: g
	});
	let v = Math.min(Math.max(d, Math.abs(f - t.x) * .6), er * a);
	return _.push({
		op: "C",
		c1: {
			x: f,
			y: g.y - v
		},
		c2: {
			x: t.x,
			y: t.y - v
		},
		to: t
	}), _;
}
var Zn = 1.9, Qn = .8, $n = 1.5, er = 2.5;
function tr(e, t = {}, n = 1, r = 1) {
	return qn(e, {}, {
		...I,
		...t
	}, n, r).map(({ commands: e, ...t }) => ({
		...t,
		d: Qt(e),
		...t.lineType === "double" && { doubleD: Rn(e, l(t.widthPt)).map((e) => zn(e)).join(" ") }
	}));
}
var nr = .9, rr = .35, ir = 4, ar = .5, or = 7, X = /* @__PURE__ */ new Map();
function sr(e, t) {
	let n = X.get(e);
	if (n) return n;
	let r = t();
	return X.size >= 500 && X.delete(X.keys().next().value), X.set(e, r), r;
}
var Z = (e) => `${e.x},${e.y}`, cr = /* @__PURE__ */ new WeakMap();
function lr(e) {
	let t = cr.get(e);
	return t === void 0 && (t = [
		e.minX,
		e.maxX,
		e.boxes.map((e) => `${e.x1},${e.y1},${e.x2},${e.y2}`).join(";"),
		e.segments.map((e) => `${e.a.x},${e.a.y},${e.b.x},${e.b.y}`).join(";")
	].join("|"), cr.set(e, t)), t;
}
var ur = 340 * Math.PI / 180, dr = .6;
function fr(e, t) {
	let n = Math.max(e.lambda, .001);
	return e.theta / (1 - n * (1 - Math.exp(-1 / n))) * (t - n * (1 - Math.exp(-t / n)));
}
function pr(e, t) {
	let n = [{
		x: 0,
		y: 0
	}], r = 0, i = 0;
	for (let a = 0; a < t; a++) {
		let o = fr(e, (a + .5) / t);
		r += Math.cos(o) / t, i += Math.sin(o) / t, n.push({
			x: r,
			y: i
		});
	}
	return n;
}
function mr(e, t, n) {
	let r = n[n.length - 1], i = Math.hypot(t.x - e.x, t.y - e.y) / Math.max(1e-9, Math.hypot(r.x, r.y)), a = Math.atan2(t.y - e.y, t.x - e.x) - Math.atan2(r.y, r.x), o = Math.cos(a) * i, s = Math.sin(a) * i;
	return {
		rot: a,
		scale: i,
		map: (t) => ({
			x: e.x + o * t.x - s * t.y,
			y: e.y + s * t.x + o * t.y
		})
	};
}
function hr(e, t, n, r = 96) {
	let i = pr(n, r), { map: a } = mr(e, t, i);
	return i.map(a);
}
function gr(e, t, n) {
	return hr(e, t, n, 96)[48];
}
function _r(e) {
	let t = 0;
	for (let n = 1; n < e.length; n++) t += Math.hypot(e[n].x - e[n - 1].x, e[n].y - e[n - 1].y);
	return t;
}
function vr(e, t) {
	return Math.min(.3, e / (4 * Math.max(1, t)));
}
function yr(e, t, n, r) {
	let i = {
		theta: n,
		lambda: .15
	};
	for (let a = 0; a < 2; a++) i = {
		theta: n,
		lambda: vr(_r(hr(e, t, i, 32)), r)
	};
	return i;
}
function br(e, t, n) {
	let r = Math.max(2, Math.ceil(Math.abs(n.theta) / (Math.PI / 4))), i = pr(n, r * 24), { rot: a, scale: o, map: s } = mr(e, t, i), c = o / r, l = [];
	for (let o = 0; o < r; o++) {
		let u = fr(n, o / r) + a, d = fr(n, (o + 1) / r) + a, f = Math.abs(d - u), p = f < 1e-6 ? c / 3 : 4 / 3 * c * Math.tan(f / 4) / f, m = o === 0 ? e : s(i[o * 24]), h = o === r - 1 ? t : s(i[(o + 1) * 24]);
		l.push({
			c1: {
				x: m.x + p * Math.cos(u),
				y: m.y + p * Math.sin(u)
			},
			c2: {
				x: h.x - p * Math.cos(d),
				y: h.y - p * Math.sin(d)
			},
			to: h
		});
	}
	return l;
}
function xr(e, t, n) {
	return `M ${e.x},${e.y}` + br(e, t, n).map((e) => ` C ${e.c1.x},${e.c1.y} ${e.c2.x},${e.c2.y} ${e.to.x},${e.to.y}`).join("");
}
function Sr(e, t, n, r) {
	return sr(`fit|${Z(e)}|${Z(t)}|${Z(n)}|${r.theta}|${r.lambda}`, () => Cr(e, t, n, r));
}
function Cr(e, t, n, r) {
	let i = t.x - e.x, a = t.y - e.y, o = i * i + a * a;
	if (o < 1e-9) return r;
	let s = n.x - e.x, c = n.y - e.y, l = (s * i + c * a) / o, u = (c * i - s * a) / o, d = (e, t, n) => {
		let i = pr({
			theta: e,
			lambda: t
		}, n), a = i[n / 2], o = i[n], s = o.x * o.x + o.y * o.y, c = (a.x * o.x + a.y * o.y) / s, d = (a.y * o.x - a.x * o.y) / s;
		return (c - l) ** 2 + (d - u) ** 2 + 1e-5 * ((e - r.theta) ** 2 + (t - r.lambda) ** 2);
	}, f = {
		theta: r.theta,
		lambda: r.lambda,
		c: d(r.theta, r.lambda, 48)
	}, p = 4 * Math.PI / 180;
	for (let e = -ur; e <= ur + 1e-9; e += p) for (let t = 0; t <= .600000001; t += .05) {
		let n = d(e, t, 48);
		n < f.c && (f = {
			theta: e,
			lambda: t,
			c: n
		});
	}
	f.c = d(f.theta, f.lambda, 96);
	let m = p / 2, h = .025;
	for (let e = 0; e < 14; e++) {
		let e = !1;
		for (let [t, n] of [
			[m, 0],
			[-m, 0],
			[0, h],
			[0, -h]
		]) {
			let r = Math.max(-ur, Math.min(ur, f.theta + t)), i = Math.max(0, Math.min(dr, f.lambda + n)), a = d(r, i, 96);
			a < f.c && (f = {
				theta: r,
				lambda: i,
				c: a
			}, e = !0);
		}
		e || (m /= 2, h /= 2);
	}
	return {
		theta: f.theta,
		lambda: f.lambda
	};
}
function wr(e, t, n, r, i = 1, a = 1) {
	let o = t.nodesByPath.get(e);
	if (!o) return {
		x: 0,
		y: 0
	};
	let s = [], c = Infinity, l = -Infinity, u = (e) => {
		let t = q(e, n, i, a), o = e.node.label.length > 0, d = J(t.y, r, o), f = t.x - e.width / 2, p = t.x + e.width / 2;
		if (c = Math.min(c, f), l = Math.max(l, p), e.children.length === 0) {
			let n = o ? Math.max(d.labelY, t.y + B(e.node, r)) : t.y;
			if (e.node.isTriangle) {
				let i = Y(e, t.y, r, a);
				n = e.node.triangleYield ? i.yieldTextY : i.baseY;
			}
			let i = e.node.isTriangle ? {
				left: e.width / 2,
				right: e.width / 2
			} : R(e.node.label, r);
			s.push({
				left: f,
				right: p,
				textLeft: t.x - i.left - 2,
				textRight: t.x + i.right + 2,
				bottom: n
			});
		}
		e.children.forEach(u);
	};
	u(o);
	let d = o.children.length > 0 || o.node.isTriangle, f = (c + l) / 2;
	if (!d) return {
		x: f,
		y: s[0].bottom + or
	};
	let p = (e, t) => ({
		x: f,
		y: t + ir + r.fontSize * e
	});
	if (s.length > 1 && s.some((e) => e.textLeft <= f && f <= e.textRight)) {
		let e = [];
		for (let t of [...s].sort((e, t) => e.textLeft - t.textLeft)) {
			let n = e[e.length - 1];
			n && t.textLeft <= n[1] ? n[1] = Math.max(n[1], t.textRight) : e.push([t.textLeft, t.textRight]);
		}
		let t = e.findIndex(([e, t]) => e <= f && f <= t), n = (e) => f < e.textLeft ? e.textLeft - f : f > e.textRight ? f - e.textRight : 0, r = t > 0 ? (e[t - 1][1] + e[t][0]) / 2 : void 0, i = t >= 0 && t < e.length - 1 ? (e[t][1] + e[t + 1][0]) / 2 : void 0, a = r === void 0 ? i : i === void 0 || f - e[t][0] <= e[t][1] - f ? r : i;
		a !== void 0 && (f = a);
		let o = Math.min(...s.map(n)), c = Math.max(...s.filter((e) => n(e) - o < 1).map((e) => e.bottom));
		return p(a === void 0 ? 1 : ar, c);
	}
	let m = (e) => f < e.left ? e.left - f : f > e.right ? f - e.right : 0, h = Math.min(...s.map(m));
	return p(ar, Math.max(...s.filter((e) => m(e) === h).map((e) => e.bottom)));
}
function Tr(e, t) {
	let { lefts: n, widths: r } = L(e, t, !e.some((e) => e.script === "math"));
	return n.map((e, t) => ({
		left: e,
		width: r[t]
	}));
}
function Er(e, t, n, r, i, a = 1, o = 1, s = 0) {
	let c = Dr(e, t, n, r, i, a, o, s);
	if (!c) return;
	let l = c.baseline + (c.sub ? i.fontSize * .28 : 0);
	return c.math !== void 0 && (l = Math.max(l, c.math)), {
		x: c.x,
		y: l + or
	};
}
function Dr(e, t, n, r, i, a = 1, o = 1, s = 0) {
	let c = n.nodesByPath.get(e);
	if (!c) return;
	let l = q(c, r, a, o), u = [...c.node.label.map((e, t) => ({
		s: e,
		i: t,
		inLabel: !0
	})), ...(c.node.triangleYield ?? []).map((e, t) => ({
		s: e,
		i: t,
		inLabel: !1
	}))].filter((e) => e.s.anchor === t)[s];
	if (!u) return;
	let d = u.inLabel ? c.node.label : c.node.triangleYield ?? [], f = u.i, p = u.inLabel ? J(l.y, i, !0).labelY : Y(c, l.y, i, o).yieldTextY, m = Tr(d, i), h = d[f], g = Math.min(f + (h.anchorSpan ?? 1), d.length) - 1, _ = l.x + m[f].left, v = l.x + m[g].left + m[g].width, y = d.slice(f, g + 1), b = h.script === "math" && i.measureMath && u.inLabel ? l.y + B(c.node, i) : void 0;
	return {
		x: (_ + v) / 2,
		left: _,
		right: v,
		baseline: p,
		sub: y.some((e) => e.script === "sub"),
		sup: y.some((e) => e.script === "sup"),
		...b !== void 0 && { math: b }
	};
}
var Or = (e, t) => `${e}@${t}`, kr = (e) => `${e}@mid`;
function Ar(e, t, n, r, i, a = 1, o = 1) {
	let s = (s, c) => {
		let l = c === "from" ? e.fromAnchor : e.toAnchor, u = (c === "from" ? e.fromOccurrence : e.toOccurrence) ?? 0, d = l !== void 0 && Er(s, l, t, n, r, a, o, u) || wr(s, t, n, r, a, o), f = i[Or(e.id, c)];
		return f ? {
			x: d.x + f.dx * a,
			y: d.y + f.dy * o
		} : d;
	};
	return {
		from: s(e.fromPath, "from"),
		to: s(e.toPath, "to")
	};
}
function jr(e, t) {
	let n = t.x - e.x, r = t.y - e.y, i = Math.max(70, Math.abs(r) * .75, Math.abs(n) * .35);
	return {
		x: (e.x + t.x) / 2,
		y: (e.y + t.y) / 2 + i
	};
}
function Mr(e, t) {
	let n = jr(e, t), r = Math.atan2(t.y - n.y, t.x - n.x) - Math.atan2(n.y - e.y, n.x - e.x);
	for (; r > Math.PI;) r -= 2 * Math.PI;
	for (; r < -Math.PI;) r += 2 * Math.PI;
	return r;
}
function Nr(e, t, n) {
	return yr(e, t, Mr(e, t), n);
}
var Pr = 24;
function Fr(e, t) {
	return {
		x: (e.x + t.x) / 2,
		y: Math.max(e.y, t.y) + Pr
	};
}
var Ir = 6;
function Lr(e, t, n = 1, r = 1) {
	let i = t[kr(e)];
	if (i) return i;
	let a = t[e];
	return a ? {
		dx: a.dx / 2 / n,
		dy: a.dy / 2 / r
	} : void 0;
}
function Rr(e, t, n, r, i, a, o, s = 1, c = 1) {
	if (t === "square" || t === "rounded") {
		let o = a ? Qr(n, r, a) : Fr(n, r), s = i[e], c = {
			x: o.x + (s?.dx ?? 0),
			y: o.y + (s?.dy ?? 0)
		};
		return {
			shape: "square",
			bend: c,
			handle: c,
			handleKey: e,
			...t === "rounded" && { rounded: Ir }
		};
	}
	let l = a ? $r(n, r, a, o) : Nr(n, r, o), u = gr(n, r, l), d = kr(e), f = Lr(e, i, s, c);
	if (!f || f.dx === 0 && f.dy === 0) return {
		shape: t,
		curve: l,
		handle: u,
		handleKey: d
	};
	let p = {
		x: u.x + f.dx * s,
		y: u.y + f.dy * c
	};
	return {
		shape: t,
		curve: Sr(n, r, p, l),
		handle: p,
		handleKey: d
	};
}
function zr(e, n, r, i = 1, a = 1) {
	let o = [], s = [], c = (e, t, n) => ({
		x1: e - t / 2,
		y1: n - r.fontSize * .75,
		x2: e + t / 2,
		y2: n + r.fontSize * .25
	});
	for (let l of e.nodesByPath.values()) {
		let e = q(l, n, i, a), u = l.node.label.length > 0, d = J(e.y, r, u), f = B(l.node, r);
		if (u) {
			let { left: t, right: n } = R(l.node.label, r), i = c(e.x + (n - t) / 2, t + n, d.labelY);
			f > 0 && (i.y2 = Math.max(i.y2, e.y + f)), o.push(i);
		}
		if (l.node.isTriangle) {
			let n = Y(l, e.y, r, a), i = {
				x: e.x,
				y: n.apexY
			}, u = {
				x: e.x - l.width / 2,
				y: n.baseY
			}, d = {
				x: e.x + l.width / 2,
				y: n.baseY
			};
			t(l.node, 0, r.branchWidthPt).lineType !== "none" && s.push({
				a: i,
				b: u
			}, {
				a: i,
				b: d
			}, {
				a: u,
				b: d
			}), l.node.triangleYield && o.push(c(e.x, l.width, n.yieldTextY));
		}
		if (l.node.roof && t(l.node, 0, r.branchWidthPt).lineType !== "none") {
			let { apex: e, left: t, right: o } = Wn(l, n, r, i, a);
			s.push({
				a: e,
				b: t
			}, {
				a: e,
				b: o
			}, {
				a: t,
				b: o
			});
		}
	}
	for (let { from: t, to: o } of Kn(e, n, r)) {
		let e = q(t, n, i, a);
		s.push({
			a: {
				x: e.x,
				y: Un(t, e.y, r)
			},
			b: q(o, n, i, a)
		});
	}
	return {
		boxes: o,
		segments: s,
		minX: 0,
		maxX: e.width * i
	};
}
function Br(e, t, n) {
	let r = n.x - t.x, i = n.y - t.y, a = r * r + i * i, o = a === 0 ? 0 : Math.max(0, Math.min(1, ((e.x - t.x) * r + (e.y - t.y) * i) / a));
	return Math.hypot(e.x - (t.x + o * r), e.y - (t.y + o * i));
}
function Vr(e, t, n, r, i, o, s = 1, c = 1) {
	if (e.length === 0) return [];
	if (t.root.node.sentence) return fn(e, t, n, r, i, o, s, c);
	let l = zr(t, n, r, s, c), u = t.height * c, d = (e, t, n) => Rr(e.id, p(e.tag, i, r.branchWidthPt).shape, t, n, o, l, u, s, c), f = e.map((e) => {
		let { from: a, to: l } = Ar(e, t, n, r, o, s, c);
		return {
			connector: e,
			from: a,
			to: l,
			style: p(e.tag, i, r.branchWidthPt),
			route: d(e, a, l)
		};
	}), m = (e, t) => e.slice(1).map((n, r) => ({
		a: e[r],
		b: n,
		half: t
	})), h = Kt(t, r, n, s, c).flatMap((e) => e.runs.flatMap((t) => m(t, a(e.widthPx, e.spec.lineType)))), g = (e) => m(Jr(e.from, e.to, e.route), a(e.style.widthPx, e.style.lineType));
	for (let e of f.keys()) for (let t of ["to", "from"]) {
		let n = f[e], i = t === "to" ? n.style.headTo : n.style.headFrom;
		if (i === "none" || o[Or(n.connector.id, t)]) continue;
		let s = [...h, ...f.flatMap((t, n) => n === e ? [] : g(t))];
		if (s.length === 0) continue;
		let c = n[t], u = (e) => {
			let n = Jr(e.from, e.to, e.route), r = t === "to" ? [...n].reverse() : n, i = e[t], a = r.find((e) => Math.hypot(e.x - i.x, e.y - i.y) > 1) ?? r[r.length - 1], o = Math.hypot(i.x - a.x, i.y - a.y) || 1;
			return {
				x: (i.x - a.x) / o,
				y: (i.y - a.y) / o
			};
		};
		if (u(n).y > -.5) continue;
		let p = Hr(i, n.style.widthPx), m = p.width / 2, _ = Math.max(c.y - r.fontSize, ...l.boxes.filter((e) => e.y2 <= c.y && e.x1 < c.x + m && e.x2 > c.x - m).map((e) => e.y2 - r.fontSize * .25 + r.fontSize * .1 + p.ahead)), v = (e) => {
			let n = u(e), r = e[t];
			return s.some((e) => {
				let t = e.half + 1, i = Math.max(1, Math.ceil(Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)));
				for (let a = 0; a <= i; a++) {
					let o = {
						x: e.a.x + (e.b.x - e.a.x) * a / i - r.x,
						y: e.a.y + (e.b.y - e.a.y) * a / i - r.y
					}, s = o.x * n.x + o.y * n.y, c = Math.abs(o.x * n.y - o.y * n.x);
					if (s <= p.ahead + t && s >= -p.behind - t && c <= m + t) return !0;
				}
				return !1;
			});
		}, y = n;
		for (let e = c.y; v(y) && e - 1 >= _;) {
			--e;
			let r = {
				x: c.x,
				y: e
			}, i = t === "from" ? r : y.from, a = t === "to" ? r : y.to;
			y = {
				...y,
				from: i,
				to: a,
				route: d(n.connector, i, a)
			};
		}
		if (v(y) || (f[e] = y), i !== "arrow" && i !== "wedge") continue;
		let b = f[e], x = u(b), S = b[t], C = a(b.style.widthPx, b.style.lineType), w = p.behind + W(b.style.widthPx), T = (e) => e.some((e) => {
			let t = Math.max(1, Math.ceil(Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)));
			for (let n = 0; n <= t; n++) {
				let r = {
					x: e.a.x + (e.b.x - e.a.x) * n / t - S.x,
					y: e.a.y + (e.b.y - e.a.y) * n / t - S.y
				}, i = r.x * x.x + r.y * x.y, a = Math.abs(r.x * x.y - r.y * x.x);
				if (i < -p.behind && i > -w && a <= C + e.half) return !0;
			}
			return !1;
		});
		for (let t of f.keys()) {
			let n = f[t];
			if (t === e || n.route.shape !== "square" || o[n.route.handleKey]) continue;
			let r = n.route, i = (e) => {
				let t = {
					x: r.bend.x - x.x * e,
					y: r.bend.y - x.y * e
				};
				return {
					...n,
					route: {
						...r,
						bend: t,
						handle: t
					},
					bendShift: {
						x: (n.bendShift?.x ?? 0) - x.x * e,
						y: (n.bendShift?.y ?? 0) - x.y * e
					}
				};
			};
			if (T(g(n))) for (let e = 1; e <= 2 * w; e++) {
				let n = i(e);
				if (!T(g(n))) {
					f[t] = n;
					break;
				}
			}
		}
	}
	return f;
}
function Hr(e, t) {
	if (!qt(e)) {
		let e = W(t);
		return {
			ahead: .2 * e,
			behind: .8 * e,
			width: e * .8
		};
	}
	let n = Jt(e, t);
	return {
		ahead: n,
		behind: n,
		width: 2 * n
	};
}
function Ur(e, t, n, r, i, a, o = 1, s = 1) {
	let c = {
		minX: 0,
		minY: 0,
		maxX: e.width * o,
		maxY: e.height * s
	}, u = (e, t) => {
		c.minX = Math.min(c.minX, e.x - t), c.maxX = Math.max(c.maxX, e.x + t), c.minY = Math.min(c.minY, e.y - t), c.maxY = Math.max(c.maxY, e.y + t);
	};
	for (let t of qn(e, r, n, o, s)) for (let e of H(t.commands, 24)) u(e, l(t.widthPt) * 2);
	for (let t of Kt(e, n, r, o, s)) {
		let e = 6 + t.widthPx * 2, r = sn(t.runs.map((e) => Zt(e, !1, t.widthPx)), t.spec.label, n).label;
		r && on(r).forEach((e) => u(e, 2));
		for (let n of t.runs.flat()) c.minX = Math.min(c.minX, n.x - e), c.maxX = Math.max(c.maxX, n.x + e), c.minY = Math.min(c.minY, n.y - e), c.maxY = Math.max(c.maxY, n.y + e);
	}
	for (let t of ln(e, n, r, o, s)) {
		let e = t.spec.line ? l(t.spec.line.widthPt) : 0;
		for (let n of dn(t)) c.minX = Math.min(c.minX, n.x - e), c.maxX = Math.max(c.maxX, n.x + e), c.minY = Math.min(c.minY, n.y - e), c.maxY = Math.max(c.maxY, n.y + e);
	}
	for (let { from: l, to: d, route: f, style: p } of Vr(t, e, r, n, i, a, o, s)) {
		let e = p.label, t = sn([Gr(l, d, f)], e, n, qr(l, d, f)).label;
		t && on(t).forEach((e) => u(e, 2));
		for (let e of Jr(l, d, f)) c.minX = Math.min(c.minX, e.x - 6), c.maxX = Math.max(c.maxX, e.x + 6), c.minY = Math.min(c.minY, e.y - 6), c.maxY = Math.max(c.maxY, e.y);
	}
	return c;
}
function Wr(e, t, n) {
	let r = [], i = [
		[e, {
			x: e.x,
			y: n
		}],
		[{
			x: e.x,
			y: n
		}, {
			x: t.x,
			y: n
		}],
		[{
			x: t.x,
			y: n
		}, t]
	];
	for (let [e, t] of i) {
		let n = Math.max(2, Math.ceil(Math.hypot(t.x - e.x, t.y - e.y) / 4));
		for (let i = 0; i <= n; i++) r.push({
			x: e.x + (t.x - e.x) * i / n,
			y: e.y + (t.y - e.y) * i / n
		});
	}
	return r;
}
function Gr(e, t, n) {
	if (n.shape === "arc") return n.commands;
	if (n.shape === "square") {
		let r = [{
			x: e.x,
			y: n.bend.y
		}, {
			x: t.x,
			y: n.bend.y
		}];
		return n.rounded ? Kr([
			e,
			...r,
			t
		], n.rounded) : [
			{
				op: "M",
				to: e
			},
			...r.map((e) => ({
				op: "L",
				to: e
			})),
			{
				op: "L",
				to: t
			}
		];
	}
	return [{
		op: "M",
		to: e
	}, ...br(e, t, n.curve).map((e) => ({
		op: "C",
		c1: e.c1,
		c2: e.c2,
		to: e.to
	}))];
}
function Kr(e, t) {
	let n = [{
		op: "M",
		to: e[0]
	}], r = 4 / 3 * Math.tan(Math.PI / 8);
	for (let i = 1; i < e.length - 1; i++) {
		let [a, o, s] = [
			e[i - 1],
			e[i],
			e[i + 1]
		], c = Math.hypot(o.x - a.x, o.y - a.y), l = Math.hypot(s.x - o.x, s.y - o.y), u = Math.min(t, c / 2, l / 2);
		if (u < .5) {
			n.push({
				op: "L",
				to: o
			});
			continue;
		}
		let d = {
			x: (o.x - a.x) / c,
			y: (o.y - a.y) / c
		}, f = {
			x: (s.x - o.x) / l,
			y: (s.y - o.y) / l
		}, p = {
			x: o.x - d.x * u,
			y: o.y - d.y * u
		}, m = {
			x: o.x + f.x * u,
			y: o.y + f.y * u
		};
		n.push({
			op: "L",
			to: p
		}), n.push({
			op: "C",
			c1: {
				x: p.x + d.x * u * r,
				y: p.y + d.y * u * r
			},
			c2: {
				x: m.x - f.x * u * r,
				y: m.y - f.y * u * r
			},
			to: m
		});
	}
	return n.push({
		op: "L",
		to: e[e.length - 1]
	}), n;
}
function qr(e, t, n) {
	return n.shape === "arc" ? n.handle : n.shape === "square" ? {
		x: (e.x + t.x) / 2,
		y: n.bend.y
	} : void 0;
}
function Jr(e, t, n) {
	return n.shape === "arc" ? H(n.commands) : n.shape === "square" ? Wr(e, t, n.bend.y) : hr(e, t, n.curve);
}
function Yr(e, t, n, r, i = 2) {
	let a = 0;
	for (let o of e) Math.hypot(o.x - t.x, o.y - t.y) < 8 || Math.hypot(o.x - n.x, o.y - n.y) < 8 || (r.boxes.some((e) => o.x > e.x1 - i && o.x < e.x2 + i && o.y > e.y1 - i && o.y < e.y2 + i) || r.segments.some((e) => o.x > Math.min(e.a.x, e.b.x) - i - 1 && o.x < Math.max(e.a.x, e.b.x) + i + 1 && o.y > Math.min(e.a.y, e.b.y) - i - 1 && o.y < Math.max(e.a.y, e.b.y) + i + 1 && Br(o, e.a, e.b) < i + 1)) && a++;
	return a;
}
function Xr(e, t) {
	return t.minX === void 0 || t.maxX === void 0 ? 0 : Math.max(0, t.minX - Math.min(...e.map((e) => e.x)), Math.max(...e.map((e) => e.x)) - t.maxX);
}
var Zr = 6;
function Qr(e, t, n) {
	let r = Fr(e, t), i = r, a = Infinity;
	for (let o of [
		0,
		12,
		24,
		36,
		48,
		64,
		80,
		100,
		130,
		160,
		200
	]) {
		let s = {
			x: r.x,
			y: r.y + o
		}, c = Yr(Wr(e, t, s.y), e, t, n, Zr);
		c < a && (i = s, a = c);
	}
	return i;
}
function $r(e, t, n, r) {
	return sr(`clear|${Z(e)}|${Z(t)}|${r}|${lr(n)}`, () => ei(e, t, n, r));
}
function ei(e, t, n, r) {
	let i = Mr(e, t), a = yr(e, t, i, r), o = Infinity, s = Infinity, c = Math.PI / 180, l = [i];
	for (let e = -340; e <= 340; e += 5) l.push(e * c);
	for (let u of l) {
		let l = yr(e, t, u, r), d = hr(e, t, l), f = Yr(d, e, t, n), p = Math.abs(u - i) / (10 * c) + Xr(d, n) / 24;
		(f < o || f === o && p < s) && (a = l, o = f, s = p);
	}
	return a;
}
function ti(e, t, n = {}, r = /* @__PURE__ */ new Map(), i = 1, a = 1) {
	let o = {
		...I,
		...n
	};
	return Vr(t, e, {}, o, r, {}, i, a).map(({ connector: e, from: t, to: n, style: r, route: i }) => {
		let a = i.shape === "square" && !i.rounded ? `M ${t.x},${t.y} L ${t.x},${i.bend.y} L ${n.x},${i.bend.y} L ${n.x},${n.y}` : i.shape === "curve" ? xr(t, n, i.curve) : Qt(Gr(t, n, i)), s = sn([Gr(t, n, i)], r.label, o, qr(t, n, i)), c = r.label?.position === "on" ? s.runs.map(Qt) : [a], l = r.lineType === "double" ? ni(s.runs, r.widthPx, r.headFrom, r.headTo) : void 0;
		return {
			connector: e,
			from: t,
			to: n,
			d: a,
			pieces: c,
			style: r,
			...s.label && { label: s.label },
			...l && { doublePieces: l }
		};
	});
}
function ni(e, t, n, r) {
	return e.map((i, a) => Rn(i, t, a === 0 ? n : "none", a === e.length - 1 ? r : "none").map((e) => zn(e)).join(" "));
}
function ri(e, t = {}, n = 1, r = 1) {
	let i = {
		...I,
		...t
	};
	return Kt(e, i, {}, n, r).map(({ spec: e, runs: t, widthPx: n }) => {
		let r = sn(t.map((t) => Zt(t, e.lineType === "wavy", n)), e.label, i), a = e.lineType === "double" ? ni(r.runs, n, e.headFrom, e.headTo) : void 0;
		return {
			spec: e,
			pieces: r.runs.map(Qt),
			widthPx: n,
			...r.label && { label: r.label },
			...a && { doublePieces: a }
		};
	});
}
function ii(e, t = {}, n = 1, r = 1) {
	return ln(e, {
		...I,
		...t
	}, {}, n, r);
}
function ai(e, t = {}, n = 1, r = 1) {
	return Wn(e, {}, {
		...I,
		...t
	}, n, r);
}
function oi(e, t, n = {}, r = /* @__PURE__ */ new Map(), i = 1, a = 1) {
	return Ur(e, t, {
		...I,
		...n
	}, {}, r, {}, i, a);
}
var si = 12, ci = {
	css: ["\"Times New Roman\""],
	cjkCss: [
		"\"Yu Mincho\"",
		"\"YuMincho\"",
		"\"Hiragino Mincho ProN\""
	],
	latin: "Times New Roman",
	eastAsia: "Yu Mincho",
	generic: "serif"
}, li = {
	css: ["Arial", "\"Helvetica Neue\""],
	cjkCss: [
		"\"Yu Gothic\"",
		"\"YuGothic\"",
		"\"Hiragino Sans\""
	],
	latin: "Arial",
	eastAsia: "Yu Gothic",
	generic: "sans-serif"
}, Q = (e, t, n = [
	"Regular",
	"Italic",
	"Bold",
	"BoldItalic"
]) => [
	{
		file: `${e}${n[0]}.${t}`,
		style: "normal",
		weight: "400"
	},
	{
		file: `${e}${n[1]}.${t}`,
		style: "italic",
		weight: "400"
	},
	{
		file: `${e}${n[2]}.${t}`,
		style: "normal",
		weight: "700"
	},
	{
		file: `${e}${n[3]}.${t}`,
		style: "italic",
		weight: "700"
	}
], ui = [
	{
		family: "TeX Gyre Termes",
		dir: "tex-gyre-termes",
		faces: Q("texgyretermes-", "otf", [
			"regular",
			"italic",
			"bold",
			"bolditalic"
		]),
		generic: "serif"
	},
	{
		family: "TeX Gyre Pagella",
		dir: "tex-gyre-pagella",
		faces: Q("texgyrepagella-", "otf", [
			"regular",
			"italic",
			"bold",
			"bolditalic"
		]),
		generic: "serif"
	},
	{
		family: "STIX Two Text",
		dir: "stix-two-text",
		faces: [{
			file: "STIXTwoText-Variable.woff2",
			style: "normal",
			weight: "400 700"
		}, {
			file: "STIXTwoText-Italic-Variable.woff2",
			style: "italic",
			weight: "400 700"
		}],
		generic: "serif"
	},
	{
		family: "Charis SIL",
		dir: "charis-sil",
		faces: Q("CharisSIL-", "woff2"),
		generic: "serif"
	},
	{
		family: "Gentium Plus",
		dir: "gentium-plus",
		faces: Q("GentiumPlus-", "woff2"),
		generic: "serif"
	},
	{
		family: "Libertinus Serif",
		dir: "libertinus-serif",
		faces: Q("LibertinusSerif-", "woff2"),
		generic: "serif"
	},
	{
		family: "Noto Sans",
		dir: "noto-sans",
		faces: [{
			file: "NotoSans-Variable.woff2",
			style: "normal",
			weight: "100 900"
		}, {
			file: "NotoSans-Italic-Variable.woff2",
			style: "italic",
			weight: "100 900"
		}],
		generic: "sans-serif"
	}
];
function di(e) {
	let t = e.replace(/\s+/g, "").toLowerCase();
	return ui.find((e) => e.family.replace(/\s+/g, "").toLowerCase() === t);
}
var fi = (e) => `"${e.replace(/["\\]/g, "")}"`, $ = (e) => e === "serif" || e === "sans";
function pi(e = {}) {
	let t = e.face && !$(e.face) ? di(e.face) : void 0, n = e.face === "sans" || t?.generic === "sans-serif" ? li : ci, r = t?.family ?? (e.face && !$(e.face) ? e.face : n.latin), i = e.face && !$(e.face) ? [fi(r), ...n.css] : n.css, a = e.cjkFace === "sans" ? li : e.cjkFace === "serif" ? ci : void 0, o = e.cjkFace && !$(e.cjkFace) ? [fi(e.cjkFace)] : (a ?? n).cjkCss, s = e.cjkFace && !$(e.cjkFace) ? e.cjkFace : (a ?? n).eastAsia, c = t?.generic ?? n.generic, l = {
		css: [
			...i,
			...o,
			c
		].join(", "),
		latin: r,
		eastAsia: s
	};
	return e.color && e.color !== "000000" && (l.color = e.color), t && (l.bundled = t), l;
}
function mi(e, t = {}) {
	let n = pi(t), r = (t.sizePt ?? 12) / 12, i = {
		...e,
		font: n
	};
	return r !== 1 && (i.fontSize = e.fontSize * r, i.rowHeight = e.rowHeight * r, i.siblingGap = e.siblingGap * r, i.minNodeWidth = e.minNodeWidth * r, i.labelGap = e.labelGap * r, i.triangleHeight = e.triangleHeight * r), i;
}
var hi = "0.9.1";
export { ui as BUNDLED_FONTS, ut as DEFAULT_FONT_FAMILY, si as DEFAULT_FONT_SIZE_PT, _ as ParseError, mi as applyFontStyle, ti as arrowDrawings, W as arrowheadSize, r as branchLines, t as branchStyleOf, di as bundledFont, u as dashArray, I as defaultLayoutOptions, w as detectConnectors, ii as domainShapes, Fn as doubleLinePath, Ct as dropShift, Hn as ellipseOutline, oi as figureBounds, mt as hasPlacedParts, pi as labelFont, R as labelSides, It as layoutTree, et as parseDocument, rt as parseSentence, at as parseTree, ri as pathLines, L as placeSegments, Vn as rectOutline, p as resolveLineStyle, ai as roofTriangle, tr as sharedBranchLines, Jt as smallMarkerHalf, pt as spaceWidth, hi as version };
