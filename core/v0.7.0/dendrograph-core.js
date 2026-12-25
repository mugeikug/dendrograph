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
		if (e.node.roof) return e.children.forEach((e) => s(e, -1));
		e.children.forEach((i, c) => {
			let { widthPt: l, lineType: u } = t(e.node, c, r), d = u === "none" ? -1 : o(i, l, u);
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
function i(e, t) {
	return `${e}\u0001${t}`;
}
var a = {
	shape: "curve",
	headTo: "arrow",
	headFrom: "none",
	lineType: "solid"
}, o = 3 / 4;
function s(e) {
	return e / o;
}
function c(e, t, n, r = !1) {
	let i = u(e, t, n, r);
	return i && `${l(i.dash)} ${l(i.gap)}`;
}
var l = (e) => Math.round(e * 1e3) / 1e3;
function u(e, t, n, r = !1) {
	if (e === "solid" || e === "wavy") return;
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
function d(e, t, n) {
	let r = t.get(e);
	return {
		shape: r?.shape ?? a.shape,
		headTo: r?.headTo ?? a.headTo,
		headFrom: r?.headFrom ?? a.headFrom,
		widthPx: s(r?.widthPt ?? n),
		lineType: r?.lineType ?? a.lineType,
		color: r?.color ?? "000000",
		...r?.label && { label: r.label },
		side: r?.side ?? "below"
	};
}
var f = new Map("aliceblue:f0f8ff antiquewhite:faebd7 aqua:00ffff aquamarine:7fffd4 azure:f0ffff beige:f5f5dc bisque:ffe4c4 black:000000 blanchedalmond:ffebcd blue:0000ff blueviolet:8a2be2 brown:a52a2a burlywood:deb887 cadetblue:5f9ea0 chartreuse:7fff00 chocolate:d2691e coral:ff7f50 cornflowerblue:6495ed cornsilk:fff8dc crimson:dc143c cyan:00ffff darkblue:00008b darkcyan:008b8b darkgoldenrod:b8860b darkgray:a9a9a9 darkgreen:006400 darkgrey:a9a9a9 darkkhaki:bdb76b darkmagenta:8b008b darkolivegreen:556b2f darkorange:ff8c00 darkorchid:9932cc darkred:8b0000 darksalmon:e9967a darkseagreen:8fbc8f darkslateblue:483d8b darkslategray:2f4f4f darkslategrey:2f4f4f darkturquoise:00ced1 darkviolet:9400d3 deeppink:ff1493 deepskyblue:00bfff dimgray:696969 dimgrey:696969 dodgerblue:1e90ff firebrick:b22222 floralwhite:fffaf0 forestgreen:228b22 fuchsia:ff00ff gainsboro:dcdcdc ghostwhite:f8f8ff gold:ffd700 goldenrod:daa520 gray:808080 green:008000 greenyellow:adff2f grey:808080 honeydew:f0fff0 hotpink:ff69b4 indianred:cd5c5c indigo:4b0082 ivory:fffff0 khaki:f0e68c lavender:e6e6fa lavenderblush:fff0f5 lawngreen:7cfc00 lemonchiffon:fffacd lightblue:add8e6 lightcoral:f08080 lightcyan:e0ffff lightgoldenrodyellow:fafad2 lightgray:d3d3d3 lightgreen:90ee90 lightgrey:d3d3d3 lightpink:ffb6c1 lightsalmon:ffa07a lightseagreen:20b2aa lightskyblue:87cefa lightslategray:778899 lightslategrey:778899 lightsteelblue:b0c4de lightyellow:ffffe0 lime:00ff00 limegreen:32cd32 linen:faf0e6 magenta:ff00ff maroon:800000 mediumaquamarine:66cdaa mediumblue:0000cd mediumorchid:ba55d3 mediumpurple:9370db mediumseagreen:3cb371 mediumslateblue:7b68ee mediumspringgreen:00fa9a mediumturquoise:48d1cc mediumvioletred:c71585 midnightblue:191970 mintcream:f5fffa mistyrose:ffe4e1 moccasin:ffe4b5 navajowhite:ffdead navy:000080 oldlace:fdf5e6 olive:808000 olivedrab:6b8e23 orange:ffa500 orangered:ff4500 orchid:da70d6 palegoldenrod:eee8aa palegreen:98fb98 paleturquoise:afeeee palevioletred:db7093 papayawhip:ffefd5 peachpuff:ffdab9 peru:cd853f pink:ffc0cb plum:dda0dd powderblue:b0e0e6 purple:800080 rebeccapurple:663399 red:ff0000 rosybrown:bc8f8f royalblue:4169e1 saddlebrown:8b4513 salmon:fa8072 sandybrown:f4a460 seagreen:2e8b57 seashell:fff5ee sienna:a0522d silver:c0c0c0 skyblue:87ceeb slateblue:6a5acd slategray:708090 slategrey:708090 snow:fffafa springgreen:00ff7f steelblue:4682b4 tan:d2b48c teal:008080 thistle:d8bfd8 tomato:ff6347 turquoise:40e0d0 violet:ee82ee wheat:f5deb3 white:ffffff whitesmoke:f5f5f5 yellow:ffff00 yellowgreen:9acd32".split(" ").map((e) => e.split(":"))), p = (e) => Math.round(Math.max(0, Math.min(255, e))).toString(16).padStart(2, "0");
function m(e) {
	let t = e.trim().toLowerCase(), n = /^(.+?)\s*!\s*(\d+(?:\.\d+)?)$/.exec(t);
	if (n) {
		let e = m(n[1]), t = Number(n[2]);
		if (e === void 0 || t > 100) return;
		let r = (n) => p(255 + (parseInt(e.slice(n, n + 2), 16) - 255) * t / 100);
		return r(0) + r(2) + r(4);
	}
	let r = f.get(t);
	if (r) return r;
	let i = /^#([0-9a-f]{6})$/.exec(t);
	if (i) return i[1];
	if (i = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t), i) return i[1] + i[1] + i[2] + i[2] + i[3] + i[3];
	if (i = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(t), i && [
		i[1],
		i[2],
		i[3]
	].every((e) => Number(e) <= 255)) return p(Number(i[1])) + p(Number(i[2])) + p(Number(i[3]));
}
var h = class extends Error {
	position;
	messageEn;
	constructor(e, t, n) {
		super(e), this.name = "ParseError", this.messageEn = t, this.position = n;
	}
};
function g(e) {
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
function _(e) {
	let t = e.trim();
	return t.length >= 2 && t.startsWith("\"") && t.endsWith("\"") ? t.slice(1, -1).replace(/\\(["\\])/g, "$1") : t;
}
function v(e, t, n, r) {
	let i = /* @__PURE__ */ new Map(), a = (e, t) => {
		throw new h(`\\${n} の${e}`, `In \\${n}, ${t}`, r);
	};
	for (let n of g(e)) {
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
function y(e, t, n, r) {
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
function b(e, t, n, r = !1) {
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
function x(e) {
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
function ee(e) {
	let t = /* @__PURE__ */ new Map();
	x(e).forEach(({ name: e, node: n, depth: r, anchor: i, occurrence: a }, o) => {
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
				id: `${S(i.node.path, i.anchor, i.occurrence)}->${S(a.node.path, a.anchor, a.occurrence)}`,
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
		id: `${S(t.fromPath, t.fromAnchor)}=>${S(t.toPath, t.toAnchor)}`,
		fromPath: t.fromPath,
		toPath: t.toPath,
		tag: t.key,
		...t.fromAnchor !== void 0 && { fromAnchor: t.fromAnchor },
		...t.toAnchor !== void 0 && { toAnchor: t.toAnchor }
	});
	return n;
}
function S(e, t, n) {
	return t === void 0 ? e : n ? `${e}\`${t}#${n}` : `${e}\`${t}`;
}
var te = /[\s[\]]/;
function ne(e) {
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
				let n = C(e, a + 1);
				if (n >= 0) {
					let { anchor: r, end: o } = ue(e, n + 1);
					i(le(e.slice(a + 2, n), t), r), a = o;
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
			let t = C(e, a + 3);
			if (t >= 0) {
				let { anchor: n, end: r } = ue(e, t + 1);
				i([{
					text: e.slice(a + 4, t),
					script: e[a + 1] === "i" ? "italic" : "bold"
				}], n), a = r;
				continue;
			}
		}
		if (o === "\\") {
			let n = oe(e, a);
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
			let t = C(e, a), { anchor: n, end: r } = t >= 0 ? ue(e, t + 1) : {
				anchor: void 0,
				end: 0
			};
			if (n !== void 0) {
				i(ne(e.slice(a + 1, t)), n), a = r;
				continue;
			}
		}
		if (/\s/.test(o)) {
			n.endsWith(" ") || (n += " "), a++;
			continue;
		}
		n += o, a++;
	}
	return r(), t.map((e) => /[\uE000-\uE00C]/.test(e.text) ? {
		...e,
		text: pe(e.text)
	} : e);
}
var re = {
	",": 3 / 18,
	":": 4 / 18,
	">": 4 / 18,
	";": 5 / 18,
	"!": -3 / 18
}, ie = {
	quad: 1,
	qquad: 2,
	enspace: .5,
	enskip: .5,
	thinspace: 1 / 6,
	negthinspace: -1 / 6
}, ae = {
	pt: 1,
	mm: 72 / 25.4,
	cm: 72 / 2.54,
	in: 72
};
function oe(e, t) {
	let n = e[t + 1];
	if (n === " ") return {
		space: {
			word: !0,
			tex: "\\ "
		},
		end: t + 2
	};
	if (n !== void 0 && re[n] !== void 0) return {
		space: {
			em: re[n],
			tex: `\\${n}`
		},
		end: t + 2
	};
	let r = /^\\([A-Za-z]+)\s*/.exec(e.slice(t, t + 40));
	if (!r) return;
	if (ie[r[1]] !== void 0) return {
		space: {
			em: ie[r[1]],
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
			pt: a * ae[i[2]],
			tex: `\\hspace{${i[1]}${i[2]}}`
		},
		end: t + i[0].length
	};
}
function se(e) {
	let t = e.replace(/^\s+/, ""), n = t.length;
	for (; n > 0 && /\s/.test(t[n - 1]);) {
		let e = 0;
		for (let r = n - 2; r >= 0 && t[r] === "\\"; r--) e++;
		if (e % 2 == 1) break;
		n--;
	}
	return t.slice(0, n);
}
function ce(e, t) {
	let n = 0;
	for (let r = t; r < e.length; r++) if (e[r] === "\\") r++;
	else if (e[r] === "{") n++;
	else if (e[r] === "}" && --n === 0) return r;
	return -1;
}
function C(e, t) {
	let n = 0;
	for (let r = t; r < e.length; r++) if (e[r] === "{") n++;
	else if (e[r] === "}" && --n === 0) return r;
	return -1;
}
function le(e, t) {
	let n = [], r = 0;
	for (let i = 0; i < e.length; i++) {
		if (e[i] !== "\\" || !/^\\(it|bf)\{/.test(e.slice(i, i + 4))) continue;
		let a = C(e, i + 3);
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
function ue(e, t) {
	let n = RegExp(`^${me.slice(3, -2)}`).exec(e.slice(t));
	return n ? {
		anchor: he(n[1]),
		end: t + n[0].length
	} : {
		anchor: void 0,
		end: t
	};
}
var de = [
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
	]
];
function fe(e) {
	return de.reduce((e, [t, n]) => e.replace(t, n), e);
}
function pe(e) {
	return de.reduce((e, [, t, n]) => e.split(t).join(n), e);
}
var me = String.raw`(?:\x60(\{[^{}]*\}|[^\s\x60~@$\[\]{}\\_^,]+))?`;
function he(e) {
	if (e !== void 0) return (e.startsWith("{") ? e.slice(1, -1) : e).trim();
}
function w(e, t = !0) {
	let n = t ? se(e) : e, r = [], i = 0, a = 0, o = (e) => {
		if (e <= i) return;
		let t = n.slice(i, e).replace(/\\\$/g, "$");
		r.push(...ne(fe(t)));
	};
	for (; a < n.length;) {
		let e = n[a];
		if (e === "\\") {
			let e = /^\\([rl])lap\s*\{/.exec(n.slice(a, a + 12)), t = e ? ce(n, a + e[0].length - 1) : -1;
			if (e && t >= 0) {
				o(a);
				let s = e[1] === "r" ? "right" : "left";
				r.push(...w(n.slice(a + e[0].length, t), !1).map((e) => ({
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
			let u = RegExp(`^${me.slice(3, -2)}`).exec(n.slice(a)), d = u ? he(u[1]) : void 0;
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
function T(e) {
	for (; e.pos < e.input.length && /\s/.test(e.input[e.pos]);) e.pos++;
}
function E(e) {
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
			if (n > 0) throw new h("\"{\" に対応する \"}\" がありません", "\"{\" has no matching \"}\"", t);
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
		if (te.test(t)) break;
		e.pos++;
	}
	return e.input.slice(t, e.pos);
}
function ge(e) {
	if (e.length < 2 || e[0] !== "{" || e[e.length - 1] !== "}") return e;
	let t = 0;
	for (let n = 0; n < e.length; n++) if (e[n] === "\\") n++;
	else if (e[n] === "{") t++;
	else if (e[n] === "}" && (t--, t === 0)) return n === e.length - 1 ? e.slice(1, -1) : e;
	return e;
}
function _e(e) {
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
			arrowTag: ge(e.slice(n + 1))
		};
	}
	return { rest: e.replace(/\\~/g, "~") };
}
function ve(e) {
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
	return t.push(e.slice(n)), t.map(ge).join(" ");
}
var ye = ["△", "▲"];
function be(e, t) {
	let { rest: n, arrowTag: r } = _e(e), i = n, a = !1;
	if (t) {
		for (let e of ye) if (i.endsWith(e)) {
			a = !0, i = i.slice(0, -e.length);
			break;
		}
		!a && i.endsWith("!") && (a = !0, i = i.slice(0, -1));
	}
	return i = ge(i), {
		rest: i,
		isTriangle: a,
		arrowTag: r
	};
}
function xe(e) {
	let t = /^@(?:\{([^{}]*)\}|([^\s[\]{}\\@]+))/.exec(e.input.slice(e.pos, e.pos + 200));
	if (!t) {
		if (e.input[e.pos] !== "@") return;
		throw new h("\"]@\" の後に名前(番号など)が必要です", "A name (such as a number) is needed after \"]@\"", e.pos);
	}
	return e.pos += t[0].length, (t[1] ?? t[2]).trim();
}
function Se(e) {
	let t = {
		input: e.input,
		pos: e.pos
	};
	for (;;) {
		T(t);
		let e = t.input[t.pos];
		if (e === void 0 || e === "]") return !1;
		if (e === "[") return !0;
		if (E(t).length === 0) return !1;
	}
}
function Ce(e, t, n, r) {
	let i = [], a = [], o = (e, n) => ({
		path: `${t}-${i.length}`,
		label: e,
		children: [],
		isTriangle: !1,
		...n !== void 0 && { arrowTag: n }
	}), s = () => {
		a.length > 0 && i.push(o(w(ve(a.join(" "))))), a = [];
	};
	for (;;) {
		if (T(e), e.pos >= e.input.length) throw new h("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		if (e.input[e.pos] === "]") {
			e.pos++;
			break;
		}
		if (e.input[e.pos] === "[") {
			s(), i.push(we(e, `${t}-${i.length}`));
			continue;
		}
		let n = E(e), { rest: r, arrowTag: c } = be(n, !1);
		if (c === void 0) {
			a.push(n);
			continue;
		}
		s(), i.push(o(w(r), c));
	}
	s();
	let c = xe(e);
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
function we(e, t) {
	if (e.input[e.pos] !== "[") throw new h("\"[\" が必要です", "\"[\" expected", e.pos);
	e.pos++;
	let n = /\s/.test(e.input[e.pos] ?? "");
	T(e);
	let { rest: r, isTriangle: i, arrowTag: a } = be(n ? "" : E(e), !0), o = w(r);
	if (T(e), i) {
		let n = e.pos;
		if (Se(e)) return Ce(e, t, o, a);
		let r = 1;
		for (; e.pos < e.input.length && r > 0;) {
			let t = e.input[e.pos];
			if (t === "\\") e.pos++;
			else if (t === "[") r++;
			else if (t === "]" && (r--, r === 0)) break;
			e.pos++;
		}
		if (e.input[e.pos] !== "]") throw new h("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		let i = ve(e.input.slice(n, e.pos).trim().replace(/\s+/g, " "));
		e.pos++;
		let s = xe(e);
		return {
			path: t,
			label: o,
			children: [],
			isTriangle: !0,
			triangleYield: i.length > 0 ? w(i) : void 0,
			arrowTag: a,
			...s !== void 0 && { branchTag: s }
		};
	}
	let s = [];
	for (;;) {
		if (T(e), e.pos >= e.input.length) throw new h("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		if (e.input[e.pos] === "]") {
			e.pos++;
			break;
		}
		if (e.input[e.pos] === "[") s.push(we(e, `${t}-${s.length}`));
		else {
			let n = e.pos, r = E(e);
			if (r.length === 0) throw new h(`予期しない文字です: "${e.input[e.pos]}"`, `Unexpected character: "${e.input[e.pos]}"`, n);
			let { rest: i, arrowTag: a } = be(r, !1);
			s.push({
				path: `${t}-${s.length}`,
				label: w(i),
				children: [],
				isTriangle: !1,
				arrowTag: a
			});
		}
	}
	let c = xe(e);
	return {
		path: t,
		label: o,
		children: s,
		isTriangle: !1,
		arrowTag: a,
		...c !== void 0 && { branchTag: c }
	};
}
var Te = [
	"curve",
	"square",
	"rounded"
], D = [
	"arrow",
	"none",
	"circle",
	"square"
], O = [
	"solid",
	"dashed",
	"dotted"
], Ee = [...O, "wavy"], De = [
	"above",
	"below",
	"left",
	"right"
], Oe = [{
	key: "label",
	ja: "ラベル",
	en: "label",
	read: (e) => {
		let t = _(e);
		return t.length > 0 ? w(t) : void 0;
	},
	accepts: "\"Agree\" のような文字列",
	acceptsEn: "a text such as \"Agree\"",
	namedOnly: !0
}, {
	...y("labelpos", "ラベルの位置", "label position", [
		"above",
		"below",
		"on"
	]),
	namedOnly: !0
}], k = {
	key: "color",
	ja: "色",
	en: "color",
	read: m,
	accepts: "gray や #808080 などの色",
	acceptsEn: "a color such as gray or #808080"
}, ke = [
	y("shape", "形状", "shape", Te),
	y("to", "to側の印", "to-end marker", D),
	y("from", "from側の印", "from-end marker", D),
	b("width", "太さ", "width"),
	y("type", "線種", "line type", O),
	k,
	y("side", "線の通る側", "side", ["above", "below"]),
	...Oe
], Ae = [
	y("to", "終点の印", "end marker", D),
	y("from", "始点の印", "start marker", D),
	b("width", "太さ", "width"),
	y("type", "線種", "line type", Ee),
	k,
	b("offset", "枝からの距離", "distance from the branches", !0),
	y("side", "側", "side", De),
	...Oe
], je = [
	y("shape", "形状", "shape", [
		"square",
		"rounded",
		"hull",
		"ellipse"
	]),
	b("width", "枠線の太さ", "outline width"),
	y("type", "枠線の線種", "outline type", [...O, "none"]),
	{
		...k,
		ja: "枠線の色",
		en: "outline color"
	},
	b("padding", "余白", "padding", !0),
	{
		...k,
		key: "fill",
		ja: "塗りの色",
		en: "fill color",
		read: (e) => e.trim().toLowerCase() === "none" ? "none" : m(e),
		accepts: "gray や #808080 などの色、または none",
		acceptsEn: "a color such as gray or #808080, or none"
	}
], Me = /\\(linestyle|path|domain)(?![A-Za-z])/y;
function Ne(e) {
	Me.lastIndex = e.pos;
	let t = Me.exec(e.input);
	if (!t) return null;
	let n = t[1], r = e.pos;
	e.pos = Me.lastIndex, T(e);
	let i = "";
	if (e.input[e.pos] === "[") {
		let t = !1, r = e.pos + 1;
		for (; r < e.input.length; r++) {
			let n = e.input[r];
			if (n === "\\") r++;
			else if (n === "\"") t = !t;
			else if (n === "]" && !t) break;
		}
		if (r >= e.input.length) throw new h(`\\${n} の "[" に対応する "]" がありません`, `The "[" of \\${n} has no matching "]"`, e.pos);
		i = e.input.slice(e.pos + 1, r), e.pos = r + 1;
	}
	let a = [];
	for (;;) {
		let t = e.pos;
		T(e);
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
		if (a.length !== 1) throw new h("\\domain の後には、囲む節点の名前を {名前} の形で1つ書いてください", "\\domain needs the name of one node, as {name}", r);
	} else if (a.length === 0 || n === "path" && a.length !== 2) throw new h(`\\${n} の後には、線を引く節点の名前を ${n === "path" ? "{名前}{名前}" : "{名前} か {名前}{名前}"} の形で書いてください`, `\\${n} needs the names of the nodes it joins, as ${n === "path" ? "{name}{name}" : "{name} or {name}{name}"}`, r);
	return {
		command: n,
		args: i,
		names: a,
		position: r
	};
}
function Pe(e, t, n, r = !1) {
	let a = /* @__PURE__ */ new Map();
	for (let { name: t, node: n, anchor: r } of x(e)) a.set(t, [...a.get(t) ?? [], {
		path: n.path,
		anchor: r
	}]);
	let o = (e, t) => {
		let n = a.get(t) ?? [];
		if (n.length === 0) throw new h(`\\${e.command} の "${t}" という名前(~${t} か \`${t})がどこにもありません`, `\\${e.command}: the name "${t}" (~${t} or \`${t}) is nowhere in the tree`, e.position);
		if (n.length > 1) throw new h(`"${t}" は${n.length}か所にあるので、\\${e.command} の{ }では指せません。指したい所には、ほかで使っていない名前を付けてください`, `"${t}" is in ${n.length} places, so \\${e.command} cannot tell which one it means. Give the place a name used nowhere else`, e.position);
		return n[0];
	};
	for (let a of t) {
		let t = a.command === "path" ? Ae : a.command === "domain" ? je : ke, s = v(a.args, t, a.command, a.position);
		if (a.command === "domain") {
			let t = s.get("type"), n = (s.has("width") || s.has("color") || t !== void 0) && t !== "none", r = s.get("fill"), i = {
				path: o(a, a.names[0]).path,
				shape: s.get("shape") ?? "square",
				paddingPt: s.get("padding") ?? Ie
			};
			(r === void 0 ? !n : r !== "none") && (i.fill = r ?? Le), n && (i.line = {
				widthPt: s.get("width") ?? 1,
				lineType: t ?? "solid",
				color: s.get("color") ?? "000000"
			}), e.domains = [...e.domains ?? [], i];
			continue;
		}
		if (a.command === "linestyle") {
			let t = {};
			s.has("shape") && (t.shape = s.get("shape")), s.has("to") && (t.headTo = s.get("to")), s.has("from") && (t.headFrom = s.get("from")), s.has("width") && (t.widthPt = s.get("width")), s.has("type") && (t.lineType = s.get("type")), s.has("color") && (t.color = s.get("color")), s.has("side") && (t.side = s.get("side"));
			let c = Fe(s, a, r ? t.side ?? "below" : "above");
			if (c && (t.label = c), a.names.length === 1) {
				n.set(a.names[0], t);
				continue;
			}
			let [l, u] = a.names, d = o(a, u), f = o(a, l);
			if (d.path === f.path && d.anchor === f.anchor) throw new h("\\linestyle の2つの名前が同じ所を指しています", "The two names in \\linestyle are the same place", a.position);
			let p = i(u, l);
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
		let c = o(a, a.names[1]).path, l = o(a, a.names[0]).path, u = (e, t) => t.startsWith(`${e}-`);
		if (!u(c, l) && !u(l, c)) throw new h(`\\path の2つの節点は、一方がもう一方の下(枝をたどって行ける所)にある必要があります: {${a.names[0]}}{${a.names[1]}}`, `The two nodes of \\path must be one below the other, joined by branches: {${a.names[0]}}{${a.names[1]}}`, a.position);
		let d = {
			fromPath: c,
			toPath: l,
			offsetPt: s.get("offset") ?? Re,
			side: s.get("side") ?? "above",
			headFrom: s.get("from") ?? "none",
			headTo: s.get("to") ?? "arrow",
			lineType: s.get("type") ?? "solid",
			color: s.get("color") ?? "000000"
		};
		s.has("width") && (d.widthPt = s.get("width"));
		let f = Fe(s, a);
		f && (d.label = f), e.paths = [...e.paths ?? [], d];
	}
}
function Fe(e, t, n = "above") {
	let r = e.get("label"), i = e.get("labelpos") ?? n;
	if (!r) {
		if (e.has("labelpos")) throw new h(`\\${t.command} の labelpos= は label= と一緒に書いてください`, `In \\${t.command}, labelpos= needs a label=`, t.position);
		return;
	}
	return {
		segments: r,
		position: i
	};
}
var Ie = 3, Le = "e6e6e6", Re = 4, ze = /\\treesize\s*\[([^[\]]*)\]/y, Be = /\\branchstyle((?:\s*\[[^[\]]*\])+)(?:\s*\{([^{}]*)\})?/y, Ve = /^(\d+(?:\.\d+)?|\.\d+)\s*%$/, He = /^(\d+(?:\.\d+)?|\.\d+)\s*pt$/, Ue = [...O, "none"];
function We(e) {
	ze.lastIndex = e.pos;
	let t = ze.exec(e.input);
	if (!t) return null;
	let n = t[1].split(",").map((e) => e.trim()).map((t) => {
		if (t === "") return;
		let n = Number(Ve.exec(t)?.[1]) / 100;
		if (n > 0) return n;
		throw new h(`\\treesize には 80% のように0より大きい割合を書いてください: "${t}"`, `\\treesize takes percentages above 0, such as 80%: "${t}"`, e.pos);
	});
	if (n.length > 2) throw new h("\\treesize に書けるのは [縦, 横] の2つまでです", "\\treesize takes at most two values: [height, width]", e.pos);
	e.pos = ze.lastIndex;
	let r = {};
	return n[0] !== void 0 && (r.height = n[0]), n[1] !== void 0 && (r.width = n[1]), r;
}
function Ge(e, t) {
	let n = {};
	for (let r of e.split(",").map((e) => e.trim())) {
		if (r === "") continue;
		let e = Number(He.exec(r)?.[1]);
		if (e > 0 && n.widthPt === void 0) n.widthPt = e;
		else if (Ue.includes(r) && n.lineType === void 0) n.lineType = r;
		else throw new h(`\\branchstyle の [ ] には、太さ(2pt など)と線種(${Ue.join(" / ")})を1つずつ書けます: "${r}"`, `Each [ ] in \\branchstyle takes one width (such as 2pt) and one line type (${Ue.join(" / ")}): "${r}"`, t);
	}
	return n;
}
function Ke(e) {
	Be.lastIndex = e.pos;
	let t = Be.exec(e.input);
	if (!t) return null;
	let n = [...t[1].matchAll(/\[([^[\]]*)\]/g)].map((t) => Ge(t[1], e.pos));
	return e.pos = Be.lastIndex, t[2] === void 0 ? { specs: n } : {
		specs: n,
		tag: t[2].trim()
	};
}
var A = /\\fontstyle(?![A-Za-z])\s*\[/y;
function qe(e, t, n) {
	return {
		key: e,
		ja: t,
		en: n,
		read: (e) => {
			let t = e.trim();
			if (/^(serif|sans)$/i.test(t)) return t.toLowerCase();
			if (t.length < 2 || !t.startsWith("\"") || !t.endsWith("\"")) return;
			let n = _(t).trim();
			return n.length > 0 ? n : void 0;
		},
		accepts: "\"STIX Two Text\" のように \" \" で囲んだフォント名、または serif / sans",
		acceptsEn: "a font name in quotes, such as \"STIX Two Text\", or serif / sans"
	};
}
var Je = [
	qe("face", "フォント", "font"),
	qe("cjkface", "和文フォント", "CJK font"),
	b("size", "文字の大きさ", "size"),
	{
		...k,
		ja: "文字の色",
		en: "text color"
	}
];
function Ye(e) {
	if (A.lastIndex = e.pos, !A.exec(e.input)) return null;
	let t = e.pos, n = !1, r = A.lastIndex;
	for (; r < e.input.length; r++) {
		let t = e.input[r];
		if (t === "\\") r++;
		else if (t === "\"") n = !n;
		else if (t === "]" && !n) break;
	}
	if (r >= e.input.length) throw new h("\\fontstyle の \"[\" に対応する \"]\" がありません", "The \"[\" of \\fontstyle has no matching \"]\"", t);
	let i = v(e.input.slice(A.lastIndex, r), Je, "fontstyle", t);
	e.pos = r + 1;
	let a = {};
	return i.has("face") && (a.face = i.get("face")), i.has("cjkface") && (a.cjkFace = i.get("cjkface")), i.has("size") && (a.sizePt = i.get("size")), i.has("color") && (a.color = i.get("color")), a;
}
function Xe(t) {
	let n = {
		input: t,
		pos: 0
	};
	if (T(n), n.pos >= n.input.length) throw new h("入力が空です", "The input is empty", n.pos);
	let r = we(n, "0"), i = /* @__PURE__ */ new Map(), a = [], o = {}, s = {}, c = [];
	for (;;) {
		T(n);
		let e = Ne(n);
		if (e) {
			c.push(e);
			continue;
		}
		let t = We(n);
		if (t) {
			Object.assign(o, t);
			continue;
		}
		let r = Ye(n);
		if (r) {
			Object.assign(s, r);
			continue;
		}
		let i = Ke(n);
		if (!i) break;
		a.push(i);
	}
	if (n.pos < n.input.length) {
		let e = n.input.slice(n.pos, n.pos + 20);
		throw new h(`余分な文字があります: "${e}"`, `Unexpected text after the tree: "${e}"`, n.pos);
	}
	return e(r, a), Pe(r, c, i), {
		tree: r,
		lineStyles: i,
		treeSize: o,
		fontStyle: s,
		branchWidthPt: a.filter((e) => e.tag === void 0 && e.specs.length === 1 && e.specs[0].widthPt !== void 0).at(-1)?.specs[0].widthPt
	};
}
var j = /\\(linestyle|fontstyle|path|domain|branchstyle|treesize)(?![A-Za-z])/y;
function Ze(e) {
	let t = 0, n = !1;
	for (let r = 0; r < e.length; r++) {
		let i = e[r];
		if (i === "\\") {
			if (j.lastIndex = r, t === 0 && !n && j.test(e)) return r;
			r++;
		} else i === "$" ? n = !n : !n && i === "{" ? t++ : !n && i === "}" && t--;
	}
	return e.length;
}
function Qe(e) {
	let t = Ze(e), n = e.slice(0, t);
	if (n.trim() === "") throw new h(t < e.length ? "指定の前に文がありません" : "入力が空です", t < e.length ? "There is no sentence before the directives" : "The input is empty", t);
	let r = {
		path: "0",
		label: w(n.replace(/\s+/g, " ")),
		children: [],
		isTriangle: !1,
		sentence: !0
	}, i = {
		input: e,
		pos: t
	}, a = /* @__PURE__ */ new Map(), o = {}, s = [];
	for (;;) {
		T(i);
		let t = i.pos, n = Ne(i);
		if (n) {
			if (n.command !== "linestyle") throw new h(`\\${n.command} は文では使えません`, `\\${n.command} cannot be used in a sentence`, t);
			s.push(n);
			continue;
		}
		let r = Ye(i);
		if (r) {
			Object.assign(o, r);
			continue;
		}
		j.lastIndex = i.pos;
		let a = j.exec(e);
		if (a) throw new h(`\\${a[1]} は文では使えません`, `\\${a[1]} cannot be used in a sentence`, i.pos);
		break;
	}
	if (i.pos < i.input.length) {
		let e = i.input.slice(i.pos, i.pos + 20);
		throw new h(`余分な文字があります: "${e}"`, `Unexpected text after the directives: "${e}"`, i.pos);
	}
	return Pe(r, s, a, !0), {
		tree: r,
		lineStyles: a,
		treeSize: {},
		fontStyle: o
	};
}
function $e(e) {
	return Xe(e).tree;
}
var et = 512, M = class {
	left = [];
	right = [];
	lo = Infinity;
	hi = -Infinity;
	cover(e, t, n) {
		let r = e + et;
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
			r !== void 0 && this.cover(n - et, r + t, e.right[n] + t);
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
function N(e, t, n, r = 1) {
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
function tt(e, t) {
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
function nt(e) {
	return e.isTriangle || e.children.length === 0;
}
function rt(e) {
	return e ? e.map((e) => e.text).join("") : "";
}
var it = "\"Times New Roman\", \"Yu Mincho\", \"YuMincho\", \"Hiragino Mincho ProN\", serif", P = {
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
function at(e) {
	return (e ?? []).some((e) => e.script === "math");
}
function ot(e, t) {
	return e.space ? st(e.space, t) : e.script === "math" && t.measureMath ? t.measureMath(e.text, e.display ?? !1, t.fontSize).widthPx : t.measureText(e.text, t.fontSize, t.font?.css);
}
function st(e, t) {
	return e.word ? t.measureText(" ", t.fontSize, t.font?.css) : e.pt === void 0 ? (e.em ?? 0) * t.fontSize : s(e.pt);
}
function ct(e) {
	return (e ?? []).some((e) => e.space !== void 0 || e.lap !== void 0);
}
function F(e, t, n) {
	let r = e.map((e) => n && (e.script === "sub" || e.script === "sup") ? t.measureText(e.text, t.fontSize * .68, t.font?.css) : ot(e, t)), i = [], a = 0;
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
function I(e, t) {
	if (!ct(e)) {
		let n = lt(e, t);
		return {
			left: n / 2,
			right: n / 2
		};
	}
	let { left: n, right: r } = F(e, t, !1);
	return {
		left: n,
		right: r
	};
}
function lt(e, t) {
	return e.reduce((e, n) => e + ot(n, t), 0);
}
var ut = (e) => e.fontSize * .75;
function dt(e, t) {
	if (!ct(e)) {
		let n = at(e) ? lt(e, t) : t.measureText(rt(e), t.fontSize, t.font?.css), r = Math.max(t.minNodeWidth, n + ut(t)) / 2;
		return {
			left: r,
			right: r
		};
	}
	let { left: n, right: r } = F(e, t, !1), i = ut(t) / 2;
	return {
		left: Math.max(t.minNodeWidth / 2, n + i),
		right: Math.max(t.minNodeWidth / 2, r + i)
	};
}
function ft(e, t) {
	if (e.label.length === 0) return 0;
	let { left: n, right: r } = dt(e.label, t);
	return 2 * Math.max(n, r);
}
function pt(e, t) {
	let { left: n, right: r } = dt(e.triangleYield ?? [], t);
	return 2 * Math.max(n, r);
}
function L(e, t) {
	if (!t.measureMath) return 0;
	let n = 0;
	for (let r of e.label) {
		if (r.script !== "math") continue;
		let e = t.measureMath(r.text, r.display ?? !1, t.fontSize).heightPx;
		e > n && (n = e);
	}
	return n;
}
var mt = .25, ht = .5;
function gt(e, t, n) {
	let { rowY: r, scaleY: i, opts: a } = n, o = r[e] * i;
	if (!t) return o;
	let s = kt * a.fontSize;
	return o + s * i + _t(s, r[e + 1] - r[e] - s, i);
}
function _t(e, t, n) {
	if (e === 0 || n >= 1) return 0;
	let r = (t + e) * n - e / 3;
	return Math.max(e * n, Math.min(e, r)) - e * n;
}
function vt(e, t = 1) {
	return _t(e.drop ?? 0, e.rowBelow, t);
}
function yt(e, t) {
	return t && e.label.length === 0 && (e.children.length > 0 || e.isTriangle);
}
function bt(e, t, n) {
	if (e.label.length === 0) return t;
	let r = t + n.fontSize + n.labelGap, i = L(e, n);
	return i > 0 ? Math.max(r, t + i + n.labelGap) : r;
}
function xt(e, t) {
	let n = t.fontSize, r = e.some((e) => e.script === "math") && t.measureMath ? Math.max(...e.filter((e) => e.script === "math").map((e) => t.measureMath(e.text, e.display ?? !1, n).heightPx)) : 0, i = e.some((e) => e.script === "sup") ? .1 * n : .25 * n, a = n * (e.some((e) => e.script === "sub") ? 1.45 : 1.25);
	return [r > 0 ? 0 : i, Math.max(a, r)];
}
function St(e, t) {
	let n = {
		text: new M(),
		line: new M()
	}, r = (e) => {
		Ct(e, t, n), e.children.forEach(r);
	};
	return r(e), n;
}
function Ct(e, t, { text: n, line: r }) {
	let { opts: i, rowY: a, scaleY: o, widen: c } = t;
	{
		let { node: l, localX: u, top: d } = e;
		if (l.label.length > 0) {
			let { left: e, right: t } = dt(l.label, i), [r, a] = xt(l.label, i);
			n.box(u - e * c, d + r, u + t * c, d + a);
		} else r.box(u - .5 * c, d, u + .5 * c, d + 1);
		let f = bt(l, d, i), p = Math.max((a[e.depth + 1] ?? a[e.depth] + i.rowHeight) * o, f + 4);
		if (l.isTriangle) {
			let e = pt(l, i) * c;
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
			let [t, a] = xt(l.triangleYield ?? [], i);
			n.box(u - e / 2, p + t, u + e / 2, p + a);
		} else if (l.roof) {
			let t = Math.min(...e.children.map((e) => e.localX - Math.max(e.width, i.minNodeWidth) / 2 * c)), n = Math.max(...e.children.map((e) => e.localX + Math.max(e.width, i.minNodeWidth) / 2 * c));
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
			let n = l.branchStyles?.[t];
			n?.lineType !== "none" && r.segment({
				x: u,
				y: f
			}, {
				x: e.localX,
				y: e.top
			}, s(n?.widthPt ?? i.branchWidthPt) / 2 * c);
		});
		for (let n of t.domains.get(l.path) ?? []) wt(e, n, t, r);
	}
}
function wt(e, t, n, r) {
	let { opts: i, rowY: a, scaleY: o, widen: c } = n, l = s(t.paddingPt), u = l * c, d = [], f = (e, t, n, r) => d.push({
		x: e - u,
		y: t - l
	}, {
		x: n + u,
		y: t - l
	}, {
		x: n + u,
		y: r + l
	}, {
		x: e - u,
		y: r + l
	}), p = (e) => {
		if (e.node.label.length > 0) {
			let { left: t, right: n } = I(e.node.label, i), r = Math.max(e.top + i.fontSize * 1.25, e.top + L(e.node, i));
			f(e.localX - t * c, e.top + i.fontSize * .1, e.localX + n * c, r);
		} else d.push({
			x: e.localX,
			y: e.top - l
		});
		if (e.node.isTriangle) {
			let t = bt(e.node, e.top, i), n = Math.max((a[e.depth + 1] ?? a[e.depth] + i.rowHeight) * o, t + 4), r = e.node.triangleYield ? n + i.fontSize * 1.25 : n;
			f(e.localX - e.width / 2 * c, n, e.localX + e.width / 2 * c, r);
		}
		e.children.forEach(p);
	};
	if (p(e), t.shape === "hull") {
		let t = e.node.label.length > 0 ? e.top + i.fontSize * .1 - l - i.fontSize * .6 : e.top - l;
		r.polygon(tt({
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
function Tt(e, t, n) {
	let r = n.fontSize;
	return Math.max(N(e.text, t.text, n.siblingGap), N(e.text, t.line, mt * r), N(e.line, t.text, mt * r), N(e.line, t.line, ht * r));
}
function Et(e, t, n, r, i = e.path) {
	let { opts: a } = r, o = gt(t, yt(e, n), r), s = ft(e, a);
	if (e.isTriangle || nt(e)) {
		let n = {
			node: e,
			localX: 0,
			width: e.isTriangle ? Math.max(s, pt(e, a)) : s,
			top: o,
			depth: t,
			children: []
		};
		return {
			root: n,
			shape: St(n, r)
		};
	}
	let c = e.children.length - 1, l = e.children.map((n, a) => Et(n, t + 1, e.roof === !0, r, a === c ? i : n.path)), u = {
		text: new M(),
		line: new M()
	}, d = [];
	l.forEach((e, t) => {
		let n = t === 0 ? 0 : Math.max(d[t - 1], Tt(u, e.shape, a));
		d.push(n), u.text.add(e.shape.text, n), u.line.add(e.shape.line, n);
	});
	let f = e.children.filter((t, n) => e.branchStyles?.[n]?.lineType !== "none").length, p = d.length - 1;
	if (!e.roof && !yt(e, n) && f >= 2 && p > 0) {
		let e = l[0].root.top - o, t = (d[p] - d[0]) / 2;
		if (e > 0) {
			r.needed.set(i, [...r.needed.get(i) ?? [], t / e]);
			let n = Math.max(0, (r.slopes.get(i) ?? 0) * e - t) * 2;
			n > 0 && d.forEach((e, t) => d[t] += n * t / p);
		}
	}
	let m = l.map((e, t) => R(e.root, d[t])), h = (m[0].localX + m[p].localX) / 2, g = {
		node: e,
		localX: 0,
		width: s,
		top: o,
		depth: t,
		children: m.map((e) => R(e, -h))
	}, _ = Dt(g, a);
	if (_) return {
		root: _,
		shape: St(_, r)
	};
	let v = {
		text: new M(),
		line: new M()
	};
	return l.forEach((e, t) => {
		v.text.add(e.shape.text, d[t] - h), v.line.add(e.shape.line, d[t] - h);
	}), Ct(g, r, v), {
		root: g,
		shape: v
	};
}
function Dt(e, t) {
	let r = e.node.label.length > 0 ? t.rowHeight - t.fontSize - t.labelGap : t.rowHeight;
	if (r <= 0 || e.children.length < 2 || e.node.roof) return null;
	let i = !1, a = (e, o, s) => {
		let c = n(e.node), l = s * (r + o * t.rowHeight) - e.localX;
		return c < 0 ? l * s <= 0 ? e : (i = !0, R(e, l)) : {
			...e,
			children: e.children.map((e, t) => t === c ? a(e, o + 1, s) : e)
		};
	}, o = e.children.length - 1, s = e.children.map((e, t) => (t === 0 || t === o) && n(e.node) >= 0 ? a(e, 0, e.localX / r) : e);
	return i ? {
		...e,
		children: s
	} : null;
}
function R(e, t) {
	return {
		...e,
		localX: e.localX + t,
		children: e.children.map((e) => R(e, t))
	};
}
function Ot(e, t, n, r, i, a, o = !1) {
	let s = yt(e.node, o) ? kt * r.fontSize : 0, c = i[t] + s, l = {
		node: e.node,
		x: e.localX + n,
		y: c,
		...s > 0 && { drop: s },
		width: e.width,
		depth: t,
		rowBelow: i[t + 1] - c,
		children: e.children.map((o) => Ot(o, t + 1, n, r, i, a, e.node.roof === !0))
	};
	return a.set(e.node.path, l), l;
}
var kt = .6;
function At(e, t) {
	let n = [], r = 0;
	function i(e, a) {
		a > r && (r = a);
		let o = L(e, t);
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
function jt(e, t = {}) {
	let n = {
		...P,
		...t
	}, r = At(e, n), i = /* @__PURE__ */ new Map();
	for (let t of e.domains ?? []) i.set(t.path, [...i.get(t.path) ?? [], t]);
	let a = {
		opts: n,
		rowY: r,
		scaleY: n.scaleY ?? 1,
		widen: 1 / Math.min(1, n.scaleX ?? 1),
		domains: i
	}, o = (t) => {
		let n = {
			...a,
			slopes: t,
			needed: /* @__PURE__ */ new Map()
		};
		return {
			...Et(e, 0, !1, n),
			needed: n.needed
		};
	}, s = /* @__PURE__ */ new Map(), c = o(s);
	for (let e = 0; e < 6; e++) {
		let e = /* @__PURE__ */ new Map();
		for (let [t, n] of c.needed) {
			let r = [...n].sort((e, t) => e - t), i = r.length - Math.max(1, Math.floor(r.length * .19999999999999996));
			i > 0 && e.set(t, Math.max(s.get(t) ?? 0, r[i - 1]));
		}
		let t = [...e].every(([e, t]) => Math.abs(t - (s.get(e) ?? 0)) < .02);
		if (s = e, c = o(s), t) break;
	}
	let { root: l, shape: u } = c, d = [u.text.extent(), u.line.extent()].filter((e) => e !== null), f = Math.min(...d.map((e) => e.min)), p = -f, m = /* @__PURE__ */ new Map(), h = Ot(l, 0, p, n, r, m), g = Math.max(...d.map((e) => e.max)) - f, _ = 0;
	for (let e of m.values()) {
		let t = L(e.node, n), r = t > 0 ? e.y + t : e.y + n.fontSize, i = e.node.isTriangle ? Math.max(r + n.labelGap + n.triangleHeight, e.y + e.rowBelow) + n.fontSize * 1.3 : r + n.fontSize * .3;
		i > _ && (_ = i);
	}
	return {
		root: h,
		width: g,
		height: _,
		nodesByPath: m
	};
}
function Mt(e) {
	return e.op === "Q" ? [e.c, e.to] : e.op === "C" ? [
		e.c1,
		e.c2,
		e.to
	] : [e.to];
}
function Nt(e, t = 16) {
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
function Pt(e, t) {
	let n = e.v.x * t.v.y - e.v.y * t.v.x;
	if (Math.abs(n) < 1e-9) return;
	let r = ((t.p.x - e.p.x) * t.v.y - (t.p.y - e.p.y) * t.v.x) / n;
	return {
		x: e.p.x + r * e.v.x,
		y: e.p.y + r * e.v.y
	};
}
function z(e, t) {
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
function Ft(e, t) {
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
function It(e, t = {}, n = {}, r = 1, i = 1, a) {
	let o = {
		...P,
		...t
	}, c = e.root.node.paths ?? [];
	if (c.length === 0) return [];
	let l = (e) => W(e, n, r, i), u = (e) => (a ?? ((e, t) => vn(e, t, o)))(e, l(e).y), d = (e) => e.node.label.length > 0, f = /* @__PURE__ */ new Map(), p = (e) => f.set(e.node, [...f.get(e.node) ?? [], e]), m = c.map((t) => {
		let n = t.toPath.startsWith(`${t.fromPath}-`), r = n ? t.fromPath : t.toPath, i = n ? t.toPath : t.fromPath, a = [];
		for (let t = r;;) {
			let n = e.nodesByPath.get(t);
			if (!n || (a.push(n), t === i)) break;
			let r = i.slice(t.length + 1).split("-")[0];
			t = `${t}-${r}`;
		}
		let c = s(t.offsetPt), f = [];
		for (let e = 0; e + 1 < a.length; e++) {
			let n = {
				x: l(a[e]).x,
				y: u(a[e])
			}, r = l(a[e + 1]), i = {
				x: r.x - n.x,
				y: r.y - n.y
			}, o = Ft(i, t.side);
			f.push({
				p: {
					x: n.x + o.x * c,
					y: n.y + o.y * c
				},
				v: i
			});
		}
		let m = [];
		if (f.length === 0) return {
			spec: t,
			runs: m,
			widthPx: s(t.widthPt ?? o.branchWidthPt)
		};
		let h = [z(f[0], u(a[0]))], g = Math.max(6 * c, c + 12);
		for (let e = 1; e < a.length - 1; e++) {
			let t = a[e], n = l(t).y;
			if (d(t)) {
				h.push(z(f[e - 1], n)), m.push(h), h = [z(f[e], u(t))];
				continue;
			}
			let r = Pt(f[e - 1], f[e]);
			if (r && Math.hypot(r.x - l(t).x, r.y - n) <= g) h.push(r);
			else {
				let t = z(f[e - 1], n), r = z(f[e], n);
				h.push(t), Math.hypot(r.x - t.x, r.y - t.y) > 1e-6 && h.push(r);
			}
		}
		h.push(z(f[f.length - 1], l(a[a.length - 1]).y)), m.push(h);
		let _ = m[0], v = m[m.length - 1];
		return p({
			node: a[0],
			line: f[0],
			run: _,
			index: 0
		}), p({
			node: a[a.length - 1],
			line: f[f.length - 1],
			run: v,
			index: v.length - 1
		}), {
			spec: t,
			runs: m,
			widthPx: s(t.widthPt ?? o.branchWidthPt)
		};
	});
	for (let [e, t] of f) {
		if (t.length !== 2 || d(e)) continue;
		let [n, r] = t, i = Pt(n.line, r.line), a = Math.max(...m.filter((e) => e.runs.includes(n.run) || e.runs.includes(r.run)).map((e) => s(e.spec.offsetPt)));
		!i || Math.hypot(i.x - l(e).x, i.y - l(e).y) > Math.max(6 * a, a + 12) || (n.run[n.index] = i, r.run[r.index] = i);
	}
	for (let e of m) {
		e.spec.toPath.startsWith(`${e.spec.fromPath}-`) || (e.runs = e.runs.reverse().map((e) => [...e].reverse()));
		let t = e.runs[0], n = e.runs[e.runs.length - 1];
		t && zt(t, 0, 1, Rt(e.spec.headFrom, e.widthPx)), n && zt(n, n.length - 1, -1, Rt(e.spec.headTo, e.widthPx));
	}
	return m;
}
function Lt(e) {
	return 2 * e + 8 / 3;
}
function Rt(e, t) {
	return e === "none" ? 0 : (e === "arrow" ? .2 * Lt(t) : 1.75 * t) + 1;
}
function zt(e, t, n, r) {
	let i = e[t], a = e[t + n];
	if (!a || r <= 0) return;
	let o = Math.hypot(a.x - i.x, a.y - i.y);
	o <= r * 2 || (e[t] = {
		x: i.x + (a.x - i.x) * r / o,
		y: i.y + (a.y - i.y) * r / o
	});
}
function Bt(e, t, n) {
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
function Vt(e) {
	return e.map((e) => `${e.op} ${Mt(e).map((e) => `${e.x},${e.y}`).join(" ")}`).join(" ");
}
function B(e, t, n) {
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
var V = (e, t, n) => ({
	x: e.x + (t.x - e.x) * n,
	y: e.y + (t.y - e.y) * n
});
function Ht(e, t, n, r) {
	let i = (e, t, n) => {
		if (t.op === "L" || t.op === "M") return {
			op: t.op,
			to: V(e, t.to, n)
		};
		if (t.op === "Q") {
			let r = V(e, t.c, n);
			return {
				op: "Q",
				c: r,
				to: V(r, V(t.c, t.to, n), n)
			};
		}
		let r = V(e, t.c1, n), i = V(t.c1, t.c2, n), a = V(t.c2, t.to, n), o = V(r, i, n);
		return {
			op: "C",
			c1: r,
			c2: o,
			to: V(o, V(i, a, n), n)
		};
	}, a = (e, t) => {
		if (e.op === "L" || e.op === "M") return {
			op: e.op,
			to: e.to
		};
		if (e.op === "Q") return {
			op: "Q",
			c: V(e.c, e.to, t),
			to: e.to
		};
		let n = V(e.c1, e.c2, t), r = V(e.c2, e.to, t);
		return {
			op: "C",
			c1: V(n, r, t),
			c2: r,
			to: e.to
		};
	}, o = i(e, t, r);
	return n <= 0 ? o : a(o, n / r);
}
function Ut(e) {
	let t = [], n = 0;
	for (let r of e) {
		let e = r[0].to;
		for (let i of r.slice(1)) {
			let r = i.op === "L" ? Math.max(1, Math.ceil(Math.hypot(i.to.x - e.x, i.to.y - e.y) / 4)) : 24, a = e;
			for (let o = 1; o <= r; o++) {
				let s = B(e, i, o / r), c = Math.hypot(s.x - a.x, s.y - a.y);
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
function Wt(e, t, n, r, i) {
	if (t.length === 0) return;
	let a = e.map((e) => Ut([e])).reduce((e, t) => (t.at(-1)?.s ?? 0) > (e.at(-1)?.s ?? 0) ? t : e, []), o = i ? Ut(e) : a;
	if (o.length === 0) return;
	let s = o[o.length - 1].s, c = o.find((e) => e.s >= s / 2) ?? o[o.length - 1];
	i && (c = o.reduce((e, t) => Math.hypot(t.p.x - i.x, t.p.y - i.y) < Math.hypot(e.p.x - i.x, e.p.y - i.y) ? t : e));
	let l = I(t, r), u = l.left + l.right, d = Gt(t, r), f = i ?? c.p;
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
function Gt(e, t) {
	return Math.max(t.fontSize * 1.1, L({
		path: "",
		label: e,
		children: [],
		isTriangle: !1
	}, t));
}
function Kt(e, t) {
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
				if (o(B(n, r, a)) !== i) {
					let s = (e - 1) / 48, c = a;
					for (let e = 0; e < 20; e++) {
						let e = (s + c) / 2;
						o(B(n, r, e)) === i ? s = e : c = e;
					}
					t.push((s + c) / 2), i = !i;
				}
			}
			t.push(1);
			let a = o(n);
			for (let i = 0; i + 1 < t.length; i++) {
				if (a) e &&= (s.push(e), null);
				else {
					let a = Ht(n, r, t[i], t[i + 1]);
					e ||= [{
						op: "M",
						to: B(n, r, t[i])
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
function qt(e) {
	return [{
		x: e.box.x,
		y: e.box.y
	}, {
		x: e.box.x + e.box.w,
		y: e.box.y + e.box.h
	}];
}
function H(e, t, n, r) {
	if (!t) return { runs: e };
	let i = Wt(e, t.segments, t.position, n, r);
	return i ? {
		runs: t.position === "on" ? Kt(e, i.box) : e,
		label: i
	} : { runs: e };
}
function Jt(e, t, n, r, i, a) {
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
		let l = W(e, n, r, i);
		if (e.node.label.length > 0) {
			let n = G(l.y, t, !0), { left: r, right: i } = I(e.node.label, t), a = Math.max(n.labelY + t.fontSize * .25, l.y + L(e.node, t));
			s(l.x - r, l.y + t.fontSize * .1, l.x + i, a);
		} else o.push({
			x: l.x,
			y: l.y - a
		});
		if (e.node.isTriangle) {
			let n = K(e, l.y, t, i), r = e.node.triangleYield ? n.yieldTextY + t.fontSize * .25 : n.baseY;
			s(l.x - e.width / 2, n.baseY, l.x + e.width / 2, r);
		}
		e.children.forEach(c);
	};
	return c(e), o;
}
function Yt(e, t = {}, n = {}, r = 1, i = 1) {
	let a = {
		...P,
		...t
	};
	return (e.root.node.domains ?? []).flatMap((t) => {
		let o = e.nodesByPath.get(t.path);
		if (!o) return [];
		let c = Jt(o, a, n, r, i, s(t.paddingPt));
		if (t.shape === "hull") {
			let e = W(o, n, r, i), l = s(t.paddingPt), u = o.node.label.length > 0 ? e.y + a.fontSize * .1 - l - a.fontSize * .6 : e.y - l;
			return [{
				spec: t,
				kind: "polygon",
				points: tt({
					x: e.x,
					y: u
				}, c)
			}];
		}
		let l = Math.min(...c.map((e) => e.x)), u = Math.min(...c.map((e) => e.y)), d = Math.max(...c.map((e) => e.x)), f = Math.max(...c.map((e) => e.y));
		if (t.shape === "square") return [{
			spec: t,
			kind: "rect",
			box: {
				x: l,
				y: u,
				w: d - l,
				h: f - u
			}
		}];
		if (t.shape === "rounded") {
			let e = {
				x: l,
				y: u,
				w: d - l,
				h: f - u
			};
			return [{
				spec: t,
				kind: "rect",
				box: e,
				radius: Math.min(Xt * a.fontSize, e.w / 2, e.h / 2)
			}];
		}
		let p = (d - l) * Math.SQRT2, m = (f - u) * Math.SQRT2;
		return [{
			spec: t,
			kind: "ellipse",
			box: {
				x: (l + d - p) / 2,
				y: (u + f - m) / 2,
				w: p,
				h: m
			}
		}];
	});
}
var Xt = .5;
function Zt(e) {
	return e.kind === "polygon" ? e.points : [{
		x: e.box.x,
		y: e.box.y
	}, {
		x: e.box.x + e.box.w,
		y: e.box.y + e.box.h
	}];
}
function Qt(e, t, n, r, i, a, o = 1, s = 1) {
	let c = r.fontSize, l = e.map((e) => {
		let l = d(e.tag, i, r.branchWidthPt), u = l.side === "above" ? -1 : 1, f = (i) => {
			let l = i === "from" ? e.fromPath : e.toPath, d = i === "from" ? e.fromAnchor : e.toAnchor, f = (i === "from" ? e.fromOccurrence : e.toOccurrence) ?? 0, p = d === void 0 ? void 0 : Un(l, d, t, n, r, o, s, f), m = t.nodesByPath.get(l), h = m ? {
				x: m.x * o,
				baseline: m.y * s + c,
				sub: !1,
				sup: !1
			} : {
				x: 0,
				baseline: c,
				sub: !1,
				sup: !1
			}, g = p ?? h, _ = a[Z(e.id, i)], v = g.x + (_?.dx ?? 0) * o, y = g.baseline + (_?.dy ?? 0) * s, b = u > 0 ? rn * c + (g.sub ? an * c : 0) + nn * c : on * c + (g.sup ? sn * c : 0) - nn * c;
			return {
				x: v,
				middle: y - nn * c,
				out: b
			};
		};
		return {
			connector: e,
			style: l,
			sign: u,
			from: f("from"),
			to: f("to")
		};
	}), u = l.map(({ style: e, sign: t, from: n, to: i }) => {
		let a = Math.max(n.out, i.out), o = e.label, s = o ? Gt(o.segments, r) : 0, l = o ? o.position === "on" ? s / 2 + 3 : o.position === (t > 0 ? "below" : "above") ? 0 : s + 6 : 0, u = a + Math.max(dn * c, l);
		if (e.shape !== "curve") return {
			depth: Math.max(a + fn * c, u),
			chord: 0,
			least: u
		};
		let d = un * (Math.abs(i.x - n.x) / 2), f = Math.min(d, a + ln * cn * c);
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
	}), f = u.map((e) => e.depth), p = l.map((e, t) => t).sort((e, t) => Math.abs(l[e].to.x - l[e].from.x) - Math.abs(l[t].to.x - l[t].from.x)), m = (e) => [Math.min(l[e].from.x, l[e].to.x), Math.max(l[e].from.x, l[e].to.x)], h = [];
	for (let e of p) {
		let [t, n] = m(e);
		for (let r of h) {
			let [i, a] = m(r);
			l[r].sign === l[e].sign && Math.min(n, a) - Math.max(t, i) > 0 && (f[e] = Math.max(f[e], f[r] + pn * c));
		}
		h.push(e);
	}
	return l.map(({ connector: e, style: t, sign: n, from: r, to: i }, o) => {
		let l = t.shape !== "curve", d = l ? e.id : Wn(e.id), p = a[d]?.dy ?? 0, m = (r.middle + i.middle) / 2, h = Math.max(r.out, i.out), { chord: g, least: _ } = u[o], v = Math.max(_, f[o] + n * p * s);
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
					handleKey: d,
					...t.shape === "rounded" && { rounded: mn * c }
				}
			};
		}
		let y = g === 0 && $t(r.x, i.x, m, v, h, n, c) || hn(r.x, i.x, m + n * g, v - g, h - g, n), b = {
			shape: "arc",
			commands: y.commands,
			handle: y.bottom,
			handleKey: d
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
function $t(e, t, n, r, i, a, o) {
	let s = Math.abs(t - e) / 2, c = i + ln * cn * o, l = c / un;
	if (s <= l) return;
	let u = (l * l + c * c) / (2 * c), d = Math.asin(Math.min(1, (i + u - c) / u)), f = Math.PI / 2 - d, p = l - u * Math.cos(d), m = Math.min(1, (s - l) / ((tn - 1) * l)) ** 2, h = f + Math.max(0, en * Math.PI / 180 - f) * m, g = p * Math.tan(f) / Math.tan(h);
	return gn(e, t, n + a * i, s - g, r - i, Math.tan(h), a);
}
var en = 75, tn = 4, nn = .3, rn = .22, an = .28, on = .85, sn = .3, cn = 1.2, ln = 1.25, U = Math.tan(45 * Math.PI / 180), un = (Math.sqrt(1 + U * U) - 1) / U, dn = .3, fn = .6, pn = .45, mn = .3;
function hn(e, t, n, r, i, a) {
	let o = Math.max(1, Math.abs(t - e) / 2), s = (e + t) / 2, c, l, u;
	if (r <= un * o) c = r * r / (U * o - 2 * r), u = c + r, l = Math.sqrt(u * u * o / (U * c));
	else {
		let e = (o * o + r * r) / (2 * r);
		c = e - r, l = u = e;
	}
	return _n(e, t, s, n, l, u, c, i, a);
}
function gn(e, t, n, r, i, a, o) {
	if (!(r > 0 && i > 0) || a * r <= 2.02 * i) return;
	let s = i * (a * r - i) / (a * r - 2 * i), c = r * s / Math.sqrt(2 * s * i - i * i);
	return _n(e, t, (e + t) / 2, n, c, s, s - i, 0, o);
}
function _n(e, t, n, r, i, a, o, s, c) {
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
function W(e, t, n = 1, r = 1) {
	let i = t[e.node.path];
	return {
		x: (e.x + (i?.dx ?? 0)) * n,
		y: (e.y + (i?.dy ?? 0)) * r + vt(e, r)
	};
}
function G(e, t, n = !0) {
	let r = n ? e + t.fontSize : e;
	return {
		topY: e,
		labelY: r,
		childEdgeY: n ? r + t.labelGap : e
	};
}
function vn(e, t, n) {
	let { childEdgeY: r } = G(t, n, e.node.label.length > 0), i = L(e.node, n);
	return i > 0 ? Math.max(r, t + i + n.labelGap) : r;
}
function K(e, t, n, r = 1) {
	let i = vn(e, t, n), a = Math.max(t + e.rowBelow * r - vt(e, r), i + bn);
	return {
		apexY: i,
		baseY: a,
		yieldTextY: a + n.fontSize
	};
}
function yn(e, t, n, r = 1, i = 1, a) {
	let o = W(e, t, r, i), s = K(e, o.y, n, i), c = Infinity, l = -Infinity;
	for (let a of e.children) {
		let e = W(a, t, r, i).x, o = Math.max(a.width, n.minNodeWidth) / 2;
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
var bn = 4;
function xn(e, t, n) {
	return r(e.root, n.branchWidthPt, (e) => e in t);
}
var Sn = 4, Cn = .5, wn = 7, q = /* @__PURE__ */ new Map();
function Tn(e, t) {
	let n = q.get(e);
	if (n) return n;
	let r = t();
	return q.size >= 500 && q.delete(q.keys().next().value), q.set(e, r), r;
}
var J = (e) => `${e.x},${e.y}`, En = /* @__PURE__ */ new WeakMap();
function Dn(e) {
	let t = En.get(e);
	return t === void 0 && (t = [
		e.minX,
		e.maxX,
		e.boxes.map((e) => `${e.x1},${e.y1},${e.x2},${e.y2}`).join(";"),
		e.segments.map((e) => `${e.a.x},${e.a.y},${e.b.x},${e.b.y}`).join(";")
	].join("|"), En.set(e, t)), t;
}
var Y = 340 * Math.PI / 180, On = .6;
function kn(e, t) {
	let n = Math.max(e.lambda, .001);
	return e.theta / (1 - n * (1 - Math.exp(-1 / n))) * (t - n * (1 - Math.exp(-t / n)));
}
function An(e, t) {
	let n = [{
		x: 0,
		y: 0
	}], r = 0, i = 0;
	for (let a = 0; a < t; a++) {
		let o = kn(e, (a + .5) / t);
		r += Math.cos(o) / t, i += Math.sin(o) / t, n.push({
			x: r,
			y: i
		});
	}
	return n;
}
function jn(e, t, n) {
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
function X(e, t, n, r = 96) {
	let i = An(n, r), { map: a } = jn(e, t, i);
	return i.map(a);
}
function Mn(e, t, n) {
	return X(e, t, n, 96)[48];
}
function Nn(e) {
	let t = 0;
	for (let n = 1; n < e.length; n++) t += Math.hypot(e[n].x - e[n - 1].x, e[n].y - e[n - 1].y);
	return t;
}
function Pn(e, t) {
	return Math.min(.3, e / (4 * Math.max(1, t)));
}
function Fn(e, t, n, r) {
	let i = {
		theta: n,
		lambda: .15
	};
	for (let a = 0; a < 2; a++) i = {
		theta: n,
		lambda: Pn(Nn(X(e, t, i, 32)), r)
	};
	return i;
}
function In(e, t, n) {
	let r = Math.max(2, Math.ceil(Math.abs(n.theta) / (Math.PI / 4))), i = An(n, r * 24), { rot: a, scale: o, map: s } = jn(e, t, i), c = o / r, l = [];
	for (let o = 0; o < r; o++) {
		let u = kn(n, o / r) + a, d = kn(n, (o + 1) / r) + a, f = Math.abs(d - u), p = f < 1e-6 ? c / 3 : 4 / 3 * c * Math.tan(f / 4) / f, m = o === 0 ? e : s(i[o * 24]), h = o === r - 1 ? t : s(i[(o + 1) * 24]);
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
function Ln(e, t, n) {
	return `M ${e.x},${e.y}` + In(e, t, n).map((e) => ` C ${e.c1.x},${e.c1.y} ${e.c2.x},${e.c2.y} ${e.to.x},${e.to.y}`).join("");
}
function Rn(e, t, n, r) {
	return Tn(`fit|${J(e)}|${J(t)}|${J(n)}|${r.theta}|${r.lambda}`, () => zn(e, t, n, r));
}
function zn(e, t, n, r) {
	let i = t.x - e.x, a = t.y - e.y, o = i * i + a * a;
	if (o < 1e-9) return r;
	let s = n.x - e.x, c = n.y - e.y, l = (s * i + c * a) / o, u = (c * i - s * a) / o, d = (e, t, n) => {
		let i = An({
			theta: e,
			lambda: t
		}, n), a = i[n / 2], o = i[n], s = o.x * o.x + o.y * o.y, c = (a.x * o.x + a.y * o.y) / s, d = (a.y * o.x - a.x * o.y) / s;
		return (c - l) ** 2 + (d - u) ** 2 + 1e-5 * ((e - r.theta) ** 2 + (t - r.lambda) ** 2);
	}, f = {
		theta: r.theta,
		lambda: r.lambda,
		c: d(r.theta, r.lambda, 48)
	}, p = 4 * Math.PI / 180;
	for (let e = -Y; e <= Y + 1e-9; e += p) for (let t = 0; t <= .600000001; t += .05) {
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
			let r = Math.max(-Y, Math.min(Y, f.theta + t)), i = Math.max(0, Math.min(On, f.lambda + n)), a = d(r, i, 96);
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
function Bn(e, t, n, r, i = 1, a = 1) {
	let o = t.nodesByPath.get(e);
	if (!o) return {
		x: 0,
		y: 0
	};
	let s = [], c = Infinity, l = -Infinity, u = (e) => {
		let t = W(e, n, i, a), o = e.node.label.length > 0, d = G(t.y, r, o), f = t.x - e.width / 2, p = t.x + e.width / 2;
		if (c = Math.min(c, f), l = Math.max(l, p), e.children.length === 0) {
			let n = o ? Math.max(d.labelY, t.y + L(e.node, r)) : t.y;
			if (e.node.isTriangle) {
				let i = K(e, t.y, r, a);
				n = e.node.triangleYield ? i.yieldTextY : i.baseY;
			}
			let i = e.node.isTriangle ? {
				left: e.width / 2,
				right: e.width / 2
			} : I(e.node.label, r);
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
		y: s[0].bottom + wn
	};
	let p = (e, t) => ({
		x: f,
		y: t + Sn + r.fontSize * e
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
		return p(a === void 0 ? 1 : Cn, c);
	}
	let m = (e) => f < e.left ? e.left - f : f > e.right ? f - e.right : 0, h = Math.min(...s.map(m));
	return p(Cn, Math.max(...s.filter((e) => m(e) === h).map((e) => e.bottom)));
}
function Vn(e, t) {
	let { lefts: n, widths: r } = F(e, t, !e.some((e) => e.script === "math"));
	return n.map((e, t) => ({
		left: e,
		width: r[t]
	}));
}
function Hn(e, t, n, r, i, a = 1, o = 1, s = 0) {
	let c = Un(e, t, n, r, i, a, o, s);
	if (!c) return;
	let l = c.baseline + (c.sub ? i.fontSize * .28 : 0);
	return c.math !== void 0 && (l = Math.max(l, c.math)), {
		x: c.x,
		y: l + wn
	};
}
function Un(e, t, n, r, i, a = 1, o = 1, s = 0) {
	let c = n.nodesByPath.get(e);
	if (!c) return;
	let l = W(c, r, a, o), u = [...c.node.label.map((e, t) => ({
		s: e,
		i: t,
		inLabel: !0
	})), ...(c.node.triangleYield ?? []).map((e, t) => ({
		s: e,
		i: t,
		inLabel: !1
	}))].filter((e) => e.s.anchor === t)[s];
	if (!u) return;
	let d = u.inLabel ? c.node.label : c.node.triangleYield ?? [], f = u.i, p = u.inLabel ? G(l.y, i, !0).labelY : K(c, l.y, i, o).yieldTextY, m = Vn(d, i), h = d[f], g = Math.min(f + (h.anchorSpan ?? 1), d.length) - 1, _ = l.x + m[f].left, v = l.x + m[g].left + m[g].width, y = d.slice(f, g + 1), b = h.script === "math" && i.measureMath && u.inLabel ? l.y + L(c.node, i) : void 0;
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
var Z = (e, t) => `${e}@${t}`, Wn = (e) => `${e}@mid`;
function Gn(e, t, n, r, i, a = 1, o = 1) {
	let s = (s, c) => {
		let l = c === "from" ? e.fromAnchor : e.toAnchor, u = (c === "from" ? e.fromOccurrence : e.toOccurrence) ?? 0, d = l !== void 0 && Hn(s, l, t, n, r, a, o, u) || Bn(s, t, n, r, a, o), f = i[Z(e.id, c)];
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
function Kn(e, t) {
	let n = t.x - e.x, r = t.y - e.y, i = Math.max(70, Math.abs(r) * .75, Math.abs(n) * .35);
	return {
		x: (e.x + t.x) / 2,
		y: (e.y + t.y) / 2 + i
	};
}
function qn(e, t) {
	let n = Kn(e, t), r = Math.atan2(t.y - n.y, t.x - n.x) - Math.atan2(n.y - e.y, n.x - e.x);
	for (; r > Math.PI;) r -= 2 * Math.PI;
	for (; r < -Math.PI;) r += 2 * Math.PI;
	return r;
}
function Jn(e, t, n) {
	return Fn(e, t, qn(e, t), n);
}
var Yn = 24;
function Xn(e, t) {
	return {
		x: (e.x + t.x) / 2,
		y: Math.max(e.y, t.y) + Yn
	};
}
var Zn = 6;
function Qn(e, t, n = 1, r = 1) {
	let i = t[Wn(e)];
	if (i) return i;
	let a = t[e];
	return a ? {
		dx: a.dx / 2 / n,
		dy: a.dy / 2 / r
	} : void 0;
}
function $n(e, t, n, r, i, a, o, s = 1, c = 1) {
	if (t === "square" || t === "rounded") {
		let o = a ? pr(n, r, a) : Xn(n, r), s = i[e], c = {
			x: o.x + (s?.dx ?? 0),
			y: o.y + (s?.dy ?? 0)
		};
		return {
			shape: "square",
			bend: c,
			handle: c,
			handleKey: e,
			...t === "rounded" && { rounded: Zn }
		};
	}
	let l = a ? mr(n, r, a, o) : Jn(n, r, o), u = Mn(n, r, l), d = Wn(e), f = Qn(e, i, s, c);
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
		curve: Rn(n, r, p, l),
		handle: p,
		handleKey: d
	};
}
function er(e, n, r, i = 1, a = 1) {
	let o = [], s = [], c = (e, t, n) => ({
		x1: e - t / 2,
		y1: n - r.fontSize * .75,
		x2: e + t / 2,
		y2: n + r.fontSize * .25
	});
	for (let l of e.nodesByPath.values()) {
		let e = W(l, n, i, a), u = l.node.label.length > 0, d = G(e.y, r, u), f = L(l.node, r);
		if (u) {
			let { left: t, right: n } = I(l.node.label, r), i = c(e.x + (n - t) / 2, t + n, d.labelY);
			f > 0 && (i.y2 = Math.max(i.y2, e.y + f)), o.push(i);
		}
		if (l.node.isTriangle) {
			let n = K(l, e.y, r, a), i = {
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
			let { apex: e, left: t, right: o } = yn(l, n, r, i, a);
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
	for (let { from: t, to: o } of xn(e, n, r)) {
		let e = W(t, n, i, a);
		s.push({
			a: {
				x: e.x,
				y: vn(t, e.y, r)
			},
			b: W(o, n, i, a)
		});
	}
	return {
		boxes: o,
		segments: s,
		minX: 0,
		maxX: e.width * i
	};
}
function tr(e, t, n) {
	let r = n.x - t.x, i = n.y - t.y, a = r * r + i * i, o = a === 0 ? 0 : Math.max(0, Math.min(1, ((e.x - t.x) * r + (e.y - t.y) * i) / a));
	return Math.hypot(e.x - (t.x + o * r), e.y - (t.y + o * i));
}
function nr(e, t, n, r, i, a, o = 1, s = 1) {
	if (e.length === 0) return [];
	if (t.root.node.sentence) return Qt(e, t, n, r, i, a, o, s);
	let c = er(t, n, r, o, s), l = t.height * s, u = (e, t, n) => $n(e.id, d(e.tag, i, r.branchWidthPt).shape, t, n, a, c, l, o, s), f = e.map((e) => {
		let { from: c, to: l } = Gn(e, t, n, r, a, o, s);
		return {
			connector: e,
			from: c,
			to: l,
			style: d(e.tag, i, r.branchWidthPt),
			route: u(e, c, l)
		};
	}), p = (e, t) => e.slice(1).map((n, r) => ({
		a: e[r],
		b: n,
		half: t
	})), m = It(t, r, n, o, s).flatMap((e) => e.runs.flatMap((t) => p(t, e.widthPx / 2))), h = (e) => p(lr(e.from, e.to, e.route), e.style.widthPx / 2);
	for (let e of f.keys()) for (let t of ["to", "from"]) {
		let n = f[e], i = t === "to" ? n.style.headTo : n.style.headFrom;
		if (i === "none" || a[Z(n.connector.id, t)]) continue;
		let o = [...m, ...f.flatMap((t, n) => n === e ? [] : h(t))];
		if (o.length === 0) continue;
		let s = n[t], l = (e) => {
			let n = lr(e.from, e.to, e.route), r = t === "to" ? [...n].reverse() : n, i = e[t], a = r.find((e) => Math.hypot(e.x - i.x, e.y - i.y) > 1) ?? r[r.length - 1], o = Math.hypot(i.x - a.x, i.y - a.y) || 1;
			return {
				x: (i.x - a.x) / o,
				y: (i.y - a.y) / o
			};
		};
		if (l(n).y > -.5) continue;
		let d = rr(i, n.style.widthPx), p = d.width / 2, g = Math.max(s.y - r.fontSize, ...c.boxes.filter((e) => e.y2 <= s.y && e.x1 < s.x + p && e.x2 > s.x - p).map((e) => e.y2 - r.fontSize * .25 + r.fontSize * .1 + d.ahead)), _ = (e) => {
			let n = l(e), r = e[t];
			return o.some((e) => {
				let t = e.half + 1, i = Math.max(1, Math.ceil(Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)));
				for (let a = 0; a <= i; a++) {
					let o = {
						x: e.a.x + (e.b.x - e.a.x) * a / i - r.x,
						y: e.a.y + (e.b.y - e.a.y) * a / i - r.y
					}, s = o.x * n.x + o.y * n.y, c = Math.abs(o.x * n.y - o.y * n.x);
					if (s <= d.ahead + t && s >= -d.behind - t && c <= p + t) return !0;
				}
				return !1;
			});
		}, v = n;
		for (let e = s.y; _(v) && e - 1 >= g;) {
			--e;
			let r = {
				x: s.x,
				y: e
			}, i = t === "from" ? r : v.from, a = t === "to" ? r : v.to;
			v = {
				...v,
				from: i,
				to: a,
				route: u(n.connector, i, a)
			};
		}
		if (_(v) || (f[e] = v), i !== "arrow") continue;
		let y = f[e], b = l(y), x = y[t], ee = y.style.widthPx / 2, S = d.behind + Lt(y.style.widthPx), te = (e) => e.some((e) => {
			let t = Math.max(1, Math.ceil(Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)));
			for (let n = 0; n <= t; n++) {
				let r = {
					x: e.a.x + (e.b.x - e.a.x) * n / t - x.x,
					y: e.a.y + (e.b.y - e.a.y) * n / t - x.y
				}, i = r.x * b.x + r.y * b.y, a = Math.abs(r.x * b.y - r.y * b.x);
				if (i < -d.behind && i > -S && a <= ee + e.half) return !0;
			}
			return !1;
		});
		for (let t of f.keys()) {
			let n = f[t];
			if (t === e || n.route.shape !== "square" || a[n.route.handleKey]) continue;
			let r = n.route, i = (e) => {
				let t = {
					x: r.bend.x - b.x * e,
					y: r.bend.y - b.y * e
				};
				return {
					...n,
					route: {
						...r,
						bend: t,
						handle: t
					},
					bendShift: {
						x: (n.bendShift?.x ?? 0) - b.x * e,
						y: (n.bendShift?.y ?? 0) - b.y * e
					}
				};
			};
			if (te(h(n))) for (let e = 1; e <= 2 * S; e++) {
				let n = i(e);
				if (!te(h(n))) {
					f[t] = n;
					break;
				}
			}
		}
	}
	return f;
}
function rr(e, t) {
	if (e === "arrow") {
		let e = Lt(t);
		return {
			ahead: .2 * e,
			behind: .8 * e,
			width: e * .8
		};
	}
	let n = 1.75 * t;
	return {
		ahead: n,
		behind: n,
		width: 2 * n
	};
}
function ir(e, t, n, r, i, a, o = 1, c = 1) {
	let l = {
		minX: 0,
		minY: 0,
		maxX: e.width * o,
		maxY: e.height * c
	}, u = (e, t) => {
		l.minX = Math.min(l.minX, e.x - t), l.maxX = Math.max(l.maxX, e.x + t), l.minY = Math.min(l.minY, e.y - t), l.maxY = Math.max(l.maxY, e.y + t);
	};
	for (let t of It(e, n, r, o, c)) {
		let e = 6 + t.widthPx * 2, r = H(t.runs.map((e) => Bt(e, !1, t.widthPx)), t.spec.label, n).label;
		r && qt(r).forEach((e) => u(e, 2));
		for (let n of t.runs.flat()) l.minX = Math.min(l.minX, n.x - e), l.maxX = Math.max(l.maxX, n.x + e), l.minY = Math.min(l.minY, n.y - e), l.maxY = Math.max(l.maxY, n.y + e);
	}
	for (let t of Yt(e, n, r, o, c)) {
		let e = t.spec.line ? s(t.spec.line.widthPt) : 0;
		for (let n of Zt(t)) l.minX = Math.min(l.minX, n.x - e), l.maxX = Math.max(l.maxX, n.x + e), l.minY = Math.min(l.minY, n.y - e), l.maxY = Math.max(l.maxY, n.y + e);
	}
	for (let { from: s, to: d, route: f, style: p } of nr(t, e, r, n, i, a, o, c)) {
		let e = p.label, t = H([or(s, d, f)], e, n, cr(s, d, f)).label;
		t && qt(t).forEach((e) => u(e, 2));
		for (let e of lr(s, d, f)) l.minX = Math.min(l.minX, e.x - 6), l.maxX = Math.max(l.maxX, e.x + 6), l.minY = Math.min(l.minY, e.y - 6), l.maxY = Math.max(l.maxY, e.y);
	}
	return l;
}
function ar(e, t, n) {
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
function or(e, t, n) {
	if (n.shape === "arc") return n.commands;
	if (n.shape === "square") {
		let r = [{
			x: e.x,
			y: n.bend.y
		}, {
			x: t.x,
			y: n.bend.y
		}];
		return n.rounded ? sr([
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
	}, ...In(e, t, n.curve).map((e) => ({
		op: "C",
		c1: e.c1,
		c2: e.c2,
		to: e.to
	}))];
}
function sr(e, t) {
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
function cr(e, t, n) {
	return n.shape === "arc" ? n.handle : n.shape === "square" ? {
		x: (e.x + t.x) / 2,
		y: n.bend.y
	} : void 0;
}
function lr(e, t, n) {
	return n.shape === "arc" ? Nt(n.commands) : n.shape === "square" ? ar(e, t, n.bend.y) : X(e, t, n.curve);
}
function ur(e, t, n, r, i = 2) {
	let a = 0;
	for (let o of e) Math.hypot(o.x - t.x, o.y - t.y) < 8 || Math.hypot(o.x - n.x, o.y - n.y) < 8 || (r.boxes.some((e) => o.x > e.x1 - i && o.x < e.x2 + i && o.y > e.y1 - i && o.y < e.y2 + i) || r.segments.some((e) => o.x > Math.min(e.a.x, e.b.x) - i - 1 && o.x < Math.max(e.a.x, e.b.x) + i + 1 && o.y > Math.min(e.a.y, e.b.y) - i - 1 && o.y < Math.max(e.a.y, e.b.y) + i + 1 && tr(o, e.a, e.b) < i + 1)) && a++;
	return a;
}
function dr(e, t) {
	return t.minX === void 0 || t.maxX === void 0 ? 0 : Math.max(0, t.minX - Math.min(...e.map((e) => e.x)), Math.max(...e.map((e) => e.x)) - t.maxX);
}
var fr = 6;
function pr(e, t, n) {
	let r = Xn(e, t), i = r, a = Infinity;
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
		}, c = ur(ar(e, t, s.y), e, t, n, fr);
		c < a && (i = s, a = c);
	}
	return i;
}
function mr(e, t, n, r) {
	return Tn(`clear|${J(e)}|${J(t)}|${r}|${Dn(n)}`, () => hr(e, t, n, r));
}
function hr(e, t, n, r) {
	let i = qn(e, t), a = Fn(e, t, i, r), o = Infinity, s = Infinity, c = Math.PI / 180, l = [i];
	for (let e = -340; e <= 340; e += 5) l.push(e * c);
	for (let u of l) {
		let l = Fn(e, t, u, r), d = X(e, t, l), f = ur(d, e, t, n), p = Math.abs(u - i) / (10 * c) + dr(d, n) / 24;
		(f < o || f === o && p < s) && (a = l, o = f, s = p);
	}
	return a;
}
function gr(e, t, n = {}, r = /* @__PURE__ */ new Map(), i = 1, a = 1) {
	let o = {
		...P,
		...n
	};
	return nr(t, e, {}, o, r, {}, i, a).map(({ connector: e, from: t, to: n, style: r, route: i }) => {
		let a = i.shape === "square" && !i.rounded ? `M ${t.x},${t.y} L ${t.x},${i.bend.y} L ${n.x},${i.bend.y} L ${n.x},${n.y}` : i.shape === "curve" ? Ln(t, n, i.curve) : Vt(or(t, n, i)), s = H([or(t, n, i)], r.label, o, cr(t, n, i));
		return {
			connector: e,
			from: t,
			to: n,
			d: a,
			pieces: r.label?.position === "on" ? s.runs.map(Vt) : [a],
			style: r,
			...s.label && { label: s.label }
		};
	});
}
function _r(e, t = {}, n = 1, r = 1) {
	let i = {
		...P,
		...t
	};
	return It(e, i, {}, n, r).map(({ spec: e, runs: t, widthPx: n }) => {
		let r = H(t.map((t) => Bt(t, e.lineType === "wavy", n)), e.label, i);
		return {
			spec: e,
			pieces: r.runs.map(Vt),
			widthPx: n,
			...r.label && { label: r.label }
		};
	});
}
function vr(e, t = {}, n = 1, r = 1) {
	return Yt(e, {
		...P,
		...t
	}, {}, n, r);
}
function yr(e, t = {}, n = 1, r = 1) {
	return yn(e, {}, {
		...P,
		...t
	}, n, r);
}
function br(e, t, n = {}, r = /* @__PURE__ */ new Map(), i = 1, a = 1) {
	return ir(e, t, {
		...P,
		...n
	}, {}, r, {}, i, a);
}
var xr = 12, Sr = {
	css: ["\"Times New Roman\""],
	cjkCss: [
		"\"Yu Mincho\"",
		"\"YuMincho\"",
		"\"Hiragino Mincho ProN\""
	],
	latin: "Times New Roman",
	eastAsia: "Yu Mincho",
	generic: "serif"
}, Cr = {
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
], wr = [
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
function Tr(e) {
	let t = e.replace(/\s+/g, "").toLowerCase();
	return wr.find((e) => e.family.replace(/\s+/g, "").toLowerCase() === t);
}
var Er = (e) => `"${e.replace(/["\\]/g, "")}"`, $ = (e) => e === "serif" || e === "sans";
function Dr(e = {}) {
	let t = e.face && !$(e.face) ? Tr(e.face) : void 0, n = e.face === "sans" || t?.generic === "sans-serif" ? Cr : Sr, r = t?.family ?? (e.face && !$(e.face) ? e.face : n.latin), i = e.face && !$(e.face) ? [Er(r), ...n.css] : n.css, a = e.cjkFace === "sans" ? Cr : e.cjkFace === "serif" ? Sr : void 0, o = e.cjkFace && !$(e.cjkFace) ? [Er(e.cjkFace)] : (a ?? n).cjkCss, s = e.cjkFace && !$(e.cjkFace) ? e.cjkFace : (a ?? n).eastAsia, c = t?.generic ?? n.generic, l = {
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
function Or(e, t = {}) {
	let n = Dr(t), r = (t.sizePt ?? 12) / 12, i = {
		...e,
		font: n
	};
	return r !== 1 && (i.fontSize = e.fontSize * r, i.rowHeight = e.rowHeight * r, i.siblingGap = e.siblingGap * r, i.minNodeWidth = e.minNodeWidth * r, i.labelGap = e.labelGap * r, i.triangleHeight = e.triangleHeight * r), i;
}
var kr = "0.7.0";
export { wr as BUNDLED_FONTS, it as DEFAULT_FONT_FAMILY, xr as DEFAULT_FONT_SIZE_PT, h as ParseError, Or as applyFontStyle, gr as arrowDrawings, r as branchLines, t as branchStyleOf, Tr as bundledFont, c as dashArray, P as defaultLayoutOptions, ee as detectConnectors, vr as domainShapes, vt as dropShift, br as figureBounds, ct as hasPlacedParts, Dr as labelFont, I as labelSides, jt as layoutTree, Xe as parseDocument, Qe as parseSentence, $e as parseTree, _r as pathLines, F as placeSegments, d as resolveLineStyle, yr as roofTriangle, st as spaceWidth, kr as version };
