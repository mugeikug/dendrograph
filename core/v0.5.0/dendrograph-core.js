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
		...r?.label && { label: r.label }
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
		for (let n of [...e.label, ...e.triangleYield ?? []]) n.anchor !== void 0 && t.push({
			name: n.anchor,
			node: e,
			depth: r,
			anchor: n.anchor
		});
		e.children.forEach((e) => n(e, r + 1));
	};
	return n(e, 0), t;
}
function ee(e) {
	let t = /* @__PURE__ */ new Map();
	x(e).forEach(({ name: e, node: n, depth: r, anchor: i }, a) => {
		t.set(e, [...t.get(e) ?? [], {
			node: n,
			depth: r,
			order: a,
			...i !== void 0 && { anchor: i }
		}]);
	});
	let n = [];
	for (let [e, r] of t) {
		if (r.length < 2) continue;
		let t = [...r].sort((e, t) => e.depth === t.depth ? t.order - e.order : t.depth - e.depth);
		for (let r = 0; r < t.length - 1; r++) {
			let i = t[r], a = t[r + 1];
			n.push({
				id: `${S(i.node.path, i.anchor)}->${S(a.node.path, a.anchor)}`,
				fromPath: i.node.path,
				toPath: a.node.path,
				tag: e,
				...i.anchor !== void 0 && { fromAnchor: i.anchor },
				...a.anchor !== void 0 && { toAnchor: a.anchor }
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
function S(e, t) {
	return t === void 0 ? e : `${e}\`${t}`;
}
var C = /[\s[\]]/;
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
		let t = e[a];
		if (t === "_" || t === "^") {
			let n = t === "_" ? "sub" : "sup";
			if (e[a + 1] === "{") {
				let t = w(e, a + 1);
				if (t >= 0) {
					let { anchor: r, end: o } = T(e, t + 1);
					i(ne(e.slice(a + 2, t), n), r), a = o;
					continue;
				}
			} else {
				let t = /^[^\s\x60]+/.exec(e.slice(a + 1));
				if (t) {
					i([{
						text: t[0],
						script: n
					}], void 0), a += 1 + t[0].length;
					continue;
				}
			}
		}
		if (t === "\\" && /^\\(it|bf)\{/.test(e.slice(a, a + 4))) {
			let t = w(e, a + 3);
			if (t >= 0) {
				let { anchor: n, end: r } = T(e, t + 1);
				i([{
					text: e.slice(a + 4, t),
					script: e[a + 1] === "i" ? "italic" : "bold"
				}], n), a = r;
				continue;
			}
		}
		if (t === "{") {
			let t = w(e, a), { anchor: n, end: r } = t >= 0 ? T(e, t + 1) : {
				anchor: void 0,
				end: 0
			};
			if (n !== void 0) {
				i(te(e.slice(a + 1, t)), n), a = r;
				continue;
			}
		}
		n += t, a++;
	}
	return r(), t.map((e) => /[\uE000-\uE004]/.test(e.text) ? {
		...e,
		text: ae(e.text)
	} : e);
}
function w(e, t) {
	let n = 0;
	for (let r = t; r < e.length; r++) if (e[r] === "{") n++;
	else if (e[r] === "}" && --n === 0) return r;
	return -1;
}
function ne(e, t) {
	let n = [], r = 0;
	for (let i = 0; i < e.length; i++) {
		if (e[i] !== "\\" || !/^\\(it|bf)\{/.test(e.slice(i, i + 4))) continue;
		let a = w(e, i + 3);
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
function T(e, t) {
	let n = RegExp(`^${oe.slice(3, -2)}`).exec(e.slice(t));
	return n ? {
		anchor: se(n[1]),
		end: t + n[0].length
	} : {
		anchor: void 0,
		end: t
	};
}
var re = [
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
	]
];
function ie(e) {
	return re.reduce((e, [t, n]) => e.replace(t, n), e);
}
function ae(e) {
	return re.reduce((e, [, t, n]) => e.split(t).join(n), e);
}
var oe = String.raw`(?:\x60(\{[^{}]*\}|[^\s\x60~@$\[\]{}\\_^,]+))?`;
function se(e) {
	if (e !== void 0) return (e.startsWith("{") ? e.slice(1, -1) : e).trim();
}
function E(e) {
	let t = [], n = 0, r = 0, i = (r) => {
		if (r <= n) return;
		let i = e.slice(n, r).replace(/\\\$/g, "$");
		t.push(...te(ie(i)));
	};
	for (; r < e.length;) {
		let a = e[r];
		if (a === "\\") {
			r += 2;
			continue;
		}
		if (a === "$") {
			let a = e[r + 1] === "$", o = a ? "$$" : "$", s = r + o.length, c = s, l = -1;
			for (; c < e.length;) {
				if (e[c] === "\\") {
					c += 2;
					continue;
				}
				if (e.startsWith(o, c)) {
					l = c;
					break;
				}
				c++;
			}
			if (l === -1) {
				r++;
				continue;
			}
			i(r), r = l + o.length;
			let u = RegExp(`^${oe.slice(3, -2)}`).exec(e.slice(r)), d = u ? se(u[1]) : void 0;
			t.push({
				text: e.slice(s, l),
				script: "math",
				display: a,
				...d !== void 0 && { anchor: d }
			}), u && (r += u[0].length), n = r;
			continue;
		}
		r++;
	}
	return i(e.length), t;
}
function D(e) {
	for (; e.pos < e.input.length && /\s/.test(e.input[e.pos]);) e.pos++;
}
function O(e) {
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
		if (C.test(t)) break;
		e.pos++;
	}
	return e.input.slice(t, e.pos);
}
function ce(e) {
	if (e.length < 2 || e[0] !== "{" || e[e.length - 1] !== "}") return e;
	let t = 0;
	for (let n = 0; n < e.length; n++) if (e[n] === "\\") n++;
	else if (e[n] === "{") t++;
	else if (e[n] === "}" && (t--, t === 0)) return n === e.length - 1 ? e.slice(1, -1) : e;
	return e;
}
function le(e) {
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
			arrowTag: ce(e.slice(n + 1))
		};
	}
	return { rest: e.replace(/\\~/g, "~") };
}
function ue(e) {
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
	return t.push(e.slice(n)), t.map(ce).join(" ");
}
var de = ["△", "▲"];
function fe(e, t) {
	let { rest: n, arrowTag: r } = le(e), i = n, a = !1;
	if (t) {
		for (let e of de) if (i.endsWith(e)) {
			a = !0, i = i.slice(0, -e.length);
			break;
		}
		!a && i.endsWith("!") && (a = !0, i = i.slice(0, -1));
	}
	return i = ce(i), {
		rest: i,
		isTriangle: a,
		arrowTag: r
	};
}
function pe(e) {
	let t = /^@(?:\{([^{}]*)\}|([^\s[\]{}\\@]+))/.exec(e.input.slice(e.pos, e.pos + 200));
	if (!t) {
		if (e.input[e.pos] !== "@") return;
		throw new h("\"]@\" の後に名前(番号など)が必要です", "A name (such as a number) is needed after \"]@\"", e.pos);
	}
	return e.pos += t[0].length, (t[1] ?? t[2]).trim();
}
function me(e) {
	let t = {
		input: e.input,
		pos: e.pos
	};
	for (;;) {
		D(t);
		let e = t.input[t.pos];
		if (e === void 0 || e === "]") return !1;
		if (e === "[") return !0;
		if (O(t).length === 0) return !1;
	}
}
function he(e, t, n, r) {
	let i = [], a = [], o = (e, n) => ({
		path: `${t}-${i.length}`,
		label: e,
		children: [],
		isTriangle: !1,
		...n !== void 0 && { arrowTag: n }
	}), s = () => {
		a.length > 0 && i.push(o(E(ue(a.join(" "))))), a = [];
	};
	for (;;) {
		if (D(e), e.pos >= e.input.length) throw new h("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		if (e.input[e.pos] === "]") {
			e.pos++;
			break;
		}
		if (e.input[e.pos] === "[") {
			s(), i.push(ge(e, `${t}-${i.length}`));
			continue;
		}
		let n = O(e), { rest: r, arrowTag: c } = fe(n, !1);
		if (c === void 0) {
			a.push(n);
			continue;
		}
		s(), i.push(o(E(r), c));
	}
	s();
	let c = pe(e);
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
function ge(e, t) {
	if (e.input[e.pos] !== "[") throw new h("\"[\" が必要です", "\"[\" expected", e.pos);
	e.pos++;
	let n = /\s/.test(e.input[e.pos] ?? "");
	D(e);
	let { rest: r, isTriangle: i, arrowTag: a } = fe(n ? "" : O(e), !0), o = E(r);
	if (D(e), i) {
		let n = e.pos;
		if (me(e)) return he(e, t, o, a);
		let r = 1;
		for (; e.pos < e.input.length && r > 0;) {
			let t = e.input[e.pos];
			if (t === "\\") e.pos++;
			else if (t === "[") r++;
			else if (t === "]" && (r--, r === 0)) break;
			e.pos++;
		}
		if (e.input[e.pos] !== "]") throw new h("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		let i = ue(e.input.slice(n, e.pos).trim().replace(/\s+/g, " "));
		e.pos++;
		let s = pe(e);
		return {
			path: t,
			label: o,
			children: [],
			isTriangle: !0,
			triangleYield: i.length > 0 ? E(i) : void 0,
			arrowTag: a,
			...s !== void 0 && { branchTag: s }
		};
	}
	let s = [];
	for (;;) {
		if (D(e), e.pos >= e.input.length) throw new h("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		if (e.input[e.pos] === "]") {
			e.pos++;
			break;
		}
		if (e.input[e.pos] === "[") s.push(ge(e, `${t}-${s.length}`));
		else {
			let n = e.pos, r = O(e);
			if (r.length === 0) throw new h(`予期しない文字です: "${e.input[e.pos]}"`, `Unexpected character: "${e.input[e.pos]}"`, n);
			let { rest: i, arrowTag: a } = fe(r, !1);
			s.push({
				path: `${t}-${s.length}`,
				label: E(i),
				children: [],
				isTriangle: !1,
				arrowTag: a
			});
		}
	}
	let c = pe(e);
	return {
		path: t,
		label: o,
		children: s,
		isTriangle: !1,
		arrowTag: a,
		...c !== void 0 && { branchTag: c }
	};
}
var _e = ["curve", "square"], k = [
	"arrow",
	"none",
	"circle",
	"square"
], A = [
	"solid",
	"dashed",
	"dotted"
], ve = [...A, "wavy"], ye = [
	"above",
	"below",
	"left",
	"right"
], be = [{
	key: "label",
	ja: "ラベル",
	en: "label",
	read: (e) => {
		let t = _(e);
		return t.length > 0 ? E(t) : void 0;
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
}], j = {
	key: "color",
	ja: "色",
	en: "color",
	read: m,
	accepts: "gray や #808080 などの色",
	acceptsEn: "a color such as gray or #808080"
}, xe = [
	y("shape", "形状", "shape", _e),
	y("to", "to側の印", "to-end marker", k),
	y("from", "from側の印", "from-end marker", k),
	b("width", "太さ", "width"),
	y("type", "線種", "line type", A),
	j,
	...be
], Se = [
	y("to", "終点の印", "end marker", k),
	y("from", "始点の印", "start marker", k),
	b("width", "太さ", "width"),
	y("type", "線種", "line type", ve),
	j,
	b("offset", "枝からの距離", "distance from the branches", !0),
	y("side", "側", "side", ye),
	...be
], Ce = [
	y("shape", "形状", "shape", [
		"square",
		"hull",
		"ellipse"
	]),
	b("width", "枠線の太さ", "outline width"),
	y("type", "枠線の線種", "outline type", [...A, "none"]),
	{
		...j,
		ja: "枠線の色",
		en: "outline color"
	},
	b("padding", "余白", "padding", !0),
	{
		...j,
		key: "fill",
		ja: "塗りの色",
		en: "fill color",
		read: (e) => e.trim().toLowerCase() === "none" ? "none" : m(e),
		accepts: "gray や #808080 などの色、または none",
		acceptsEn: "a color such as gray or #808080, or none"
	}
], we = /\\(linestyle|path|domain)(?![A-Za-z])/y;
function Te(e) {
	we.lastIndex = e.pos;
	let t = we.exec(e.input);
	if (!t) return null;
	let n = t[1], r = e.pos;
	e.pos = we.lastIndex, D(e);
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
		D(e);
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
function Ee(e, t, n) {
	let r = /* @__PURE__ */ new Map();
	for (let { name: t, node: n, anchor: i } of x(e)) r.set(t, [...r.get(t) ?? [], {
		path: n.path,
		anchor: i
	}]);
	let a = (e, t) => {
		let n = r.get(t) ?? [];
		if (n.length === 0) throw new h(`\\${e.command} の "${t}" という名前(~${t} か \`${t})がどこにもありません`, `\\${e.command}: the name "${t}" (~${t} or \`${t}) is nowhere in the tree`, e.position);
		if (n.length > 1) throw new h(`"${t}" は${n.length}か所にあるので、\\${e.command} の{ }では指せません。指したい所には、ほかで使っていない名前を付けてください`, `"${t}" is in ${n.length} places, so \\${e.command} cannot tell which one it means. Give the place a name used nowhere else`, e.position);
		return n[0];
	};
	for (let r of t) {
		let t = r.command === "path" ? Se : r.command === "domain" ? Ce : xe, o = v(r.args, t, r.command, r.position);
		if (r.command === "domain") {
			let t = o.get("type"), n = (o.has("width") || o.has("color") || t !== void 0) && t !== "none", i = o.get("fill"), s = {
				path: a(r, r.names[0]).path,
				shape: o.get("shape") ?? "square",
				paddingPt: o.get("padding") ?? Oe
			};
			(i === void 0 ? !n : i !== "none") && (s.fill = i ?? ke), n && (s.line = {
				widthPt: o.get("width") ?? 1,
				lineType: t ?? "solid",
				color: o.get("color") ?? "000000"
			}), e.domains = [...e.domains ?? [], s];
			continue;
		}
		if (r.command === "linestyle") {
			let t = {};
			o.has("shape") && (t.shape = o.get("shape")), o.has("to") && (t.headTo = o.get("to")), o.has("from") && (t.headFrom = o.get("from")), o.has("width") && (t.widthPt = o.get("width")), o.has("type") && (t.lineType = o.get("type")), o.has("color") && (t.color = o.get("color"));
			let s = De(o, r);
			if (s && (t.label = s), r.names.length === 1) {
				n.set(r.names[0], t);
				continue;
			}
			let [c, l] = r.names, u = a(r, l), d = a(r, c);
			if (u.path === d.path && u.anchor === d.anchor) throw new h("\\linestyle の2つの名前が同じ所を指しています", "The two names in \\linestyle are the same place", r.position);
			let f = i(l, c);
			n.set(f, t);
			let p = {
				fromPath: u.path,
				toPath: d.path,
				key: f,
				...u.anchor !== void 0 && { fromAnchor: u.anchor },
				...d.anchor !== void 0 && { toAnchor: d.anchor }
			};
			e.links = [...(e.links ?? []).filter((e) => e.key !== f), p];
			continue;
		}
		let s = a(r, r.names[1]).path, c = a(r, r.names[0]).path, l = (e, t) => t.startsWith(`${e}-`);
		if (!l(s, c) && !l(c, s)) throw new h(`\\path の2つの節点は、一方がもう一方の下(枝をたどって行ける所)にある必要があります: {${r.names[0]}}{${r.names[1]}}`, `The two nodes of \\path must be one below the other, joined by branches: {${r.names[0]}}{${r.names[1]}}`, r.position);
		let u = {
			fromPath: s,
			toPath: c,
			offsetPt: o.get("offset") ?? Ae,
			side: o.get("side") ?? "above",
			headFrom: o.get("from") ?? "none",
			headTo: o.get("to") ?? "arrow",
			lineType: o.get("type") ?? "solid",
			color: o.get("color") ?? "000000"
		};
		o.has("width") && (u.widthPt = o.get("width"));
		let d = De(o, r);
		d && (u.label = d), e.paths = [...e.paths ?? [], u];
	}
}
function De(e, t) {
	let n = e.get("label"), r = e.get("labelpos") ?? "above";
	if (!n) {
		if (e.has("labelpos")) throw new h(`\\${t.command} の labelpos= は label= と一緒に書いてください`, `In \\${t.command}, labelpos= needs a label=`, t.position);
		return;
	}
	return {
		segments: n,
		position: r
	};
}
var Oe = 3, ke = "e6e6e6", Ae = 4, je = /\\treesize\s*\[([^[\]]*)\]/y, Me = /\\branchstyle((?:\s*\[[^[\]]*\])+)(?:\s*\{([^{}]*)\})?/y, Ne = /^(\d+(?:\.\d+)?|\.\d+)\s*%$/, Pe = /^(\d+(?:\.\d+)?|\.\d+)\s*pt$/, Fe = [...A, "none"];
function Ie(e) {
	je.lastIndex = e.pos;
	let t = je.exec(e.input);
	if (!t) return null;
	let n = t[1].split(",").map((e) => e.trim()).map((t) => {
		if (t === "") return;
		let n = Number(Ne.exec(t)?.[1]) / 100;
		if (n > 0) return n;
		throw new h(`\\treesize には 80% のように0より大きい割合を書いてください: "${t}"`, `\\treesize takes percentages above 0, such as 80%: "${t}"`, e.pos);
	});
	if (n.length > 2) throw new h("\\treesize に書けるのは [縦, 横] の2つまでです", "\\treesize takes at most two values: [height, width]", e.pos);
	e.pos = je.lastIndex;
	let r = {};
	return n[0] !== void 0 && (r.height = n[0]), n[1] !== void 0 && (r.width = n[1]), r;
}
function Le(e, t) {
	let n = {};
	for (let r of e.split(",").map((e) => e.trim())) {
		if (r === "") continue;
		let e = Number(Pe.exec(r)?.[1]);
		if (e > 0 && n.widthPt === void 0) n.widthPt = e;
		else if (Fe.includes(r) && n.lineType === void 0) n.lineType = r;
		else throw new h(`\\branchstyle の [ ] には、太さ(2pt など)と線種(${Fe.join(" / ")})を1つずつ書けます: "${r}"`, `Each [ ] in \\branchstyle takes one width (such as 2pt) and one line type (${Fe.join(" / ")}): "${r}"`, t);
	}
	return n;
}
function Re(e) {
	Me.lastIndex = e.pos;
	let t = Me.exec(e.input);
	if (!t) return null;
	let n = [...t[1].matchAll(/\[([^[\]]*)\]/g)].map((t) => Le(t[1], e.pos));
	return e.pos = Me.lastIndex, t[2] === void 0 ? { specs: n } : {
		specs: n,
		tag: t[2].trim()
	};
}
var M = /\\fontstyle(?![A-Za-z])\s*\[/y;
function ze(e, t, n) {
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
var Be = [
	ze("face", "フォント", "font"),
	ze("cjkface", "和文フォント", "CJK font"),
	b("size", "文字の大きさ", "size"),
	{
		...j,
		ja: "文字の色",
		en: "text color"
	}
];
function Ve(e) {
	if (M.lastIndex = e.pos, !M.exec(e.input)) return null;
	let t = e.pos, n = !1, r = M.lastIndex;
	for (; r < e.input.length; r++) {
		let t = e.input[r];
		if (t === "\\") r++;
		else if (t === "\"") n = !n;
		else if (t === "]" && !n) break;
	}
	if (r >= e.input.length) throw new h("\\fontstyle の \"[\" に対応する \"]\" がありません", "The \"[\" of \\fontstyle has no matching \"]\"", t);
	let i = v(e.input.slice(M.lastIndex, r), Be, "fontstyle", t);
	e.pos = r + 1;
	let a = {};
	return i.has("face") && (a.face = i.get("face")), i.has("cjkface") && (a.cjkFace = i.get("cjkface")), i.has("size") && (a.sizePt = i.get("size")), i.has("color") && (a.color = i.get("color")), a;
}
function He(t) {
	let n = {
		input: t,
		pos: 0
	};
	if (D(n), n.pos >= n.input.length) throw new h("入力が空です", "The input is empty", n.pos);
	let r = ge(n, "0"), i = /* @__PURE__ */ new Map(), a = [], o = {}, s = {}, c = [];
	for (;;) {
		D(n);
		let e = Te(n);
		if (e) {
			c.push(e);
			continue;
		}
		let t = Ie(n);
		if (t) {
			Object.assign(o, t);
			continue;
		}
		let r = Ve(n);
		if (r) {
			Object.assign(s, r);
			continue;
		}
		let i = Re(n);
		if (!i) break;
		a.push(i);
	}
	if (n.pos < n.input.length) {
		let e = n.input.slice(n.pos, n.pos + 20);
		throw new h(`余分な文字があります: "${e}"`, `Unexpected text after the tree: "${e}"`, n.pos);
	}
	return e(r, a), Ee(r, c, i), {
		tree: r,
		lineStyles: i,
		treeSize: o,
		fontStyle: s,
		branchWidthPt: a.filter((e) => e.tag === void 0 && e.specs.length === 1 && e.specs[0].widthPt !== void 0).at(-1)?.specs[0].widthPt
	};
}
function Ue(e) {
	return He(e).tree;
}
var We = 512, N = class {
	left = [];
	right = [];
	lo = Infinity;
	hi = -Infinity;
	cover(e, t, n) {
		let r = e + We;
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
			r !== void 0 && this.cover(n - We, r + t, e.right[n] + t);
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
function P(e, t, n, r = 1) {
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
function Ge(e, t) {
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
function Ke(e) {
	return e.isTriangle || e.children.length === 0;
}
function qe(e) {
	return e ? e.map((e) => e.text).join("") : "";
}
var Je = "\"Times New Roman\", \"Yu Mincho\", \"YuMincho\", \"Hiragino Mincho ProN\", serif", F = {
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
function Ye(e) {
	return (e ?? []).some((e) => e.script === "math");
}
function I(e, t) {
	return e.script === "math" && t.measureMath ? t.measureMath(e.text, e.display ?? !1, t.fontSize).widthPx : t.measureText(e.text, t.fontSize, t.font?.css);
}
function Xe(e, t) {
	return e.reduce((e, n) => e + I(n, t), 0);
}
var Ze = (e) => e.fontSize * .75;
function Qe(e, t) {
	if (e.label.length === 0) return 0;
	let n = Ye(e.label) ? Xe(e.label, t) : t.measureText(qe(e.label), t.fontSize, t.font?.css);
	return Math.max(t.minNodeWidth, n + Ze(t));
}
function $e(e, t) {
	let n = e.triangleYield ?? [], r = Ye(n) ? Xe(n, t) : t.measureText(qe(n), t.fontSize, t.font?.css);
	return Math.max(t.minNodeWidth, r + Ze(t));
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
var et = .25, tt = .5;
function nt(e, t, n) {
	let { rowY: r, scaleY: i, opts: a } = n, o = r[e] * i;
	if (!t) return o;
	let s = mt * a.fontSize;
	return o + s * i + rt(s, r[e + 1] - r[e] - s, i);
}
function rt(e, t, n) {
	if (e === 0 || n >= 1) return 0;
	let r = (t + e) * n - e / 3;
	return Math.max(e * n, Math.min(e, r)) - e * n;
}
function R(e, t = 1) {
	return rt(e.drop ?? 0, e.rowBelow, t);
}
function it(e, t) {
	return t && e.label.length === 0 && (e.children.length > 0 || e.isTriangle);
}
function at(e, t, n) {
	if (e.label.length === 0) return t;
	let r = t + n.fontSize + n.labelGap, i = L(e, n);
	return i > 0 ? Math.max(r, t + i + n.labelGap) : r;
}
function ot(e, t) {
	let n = t.fontSize, r = e.some((e) => e.script === "math") && t.measureMath ? Math.max(...e.filter((e) => e.script === "math").map((e) => t.measureMath(e.text, e.display ?? !1, n).heightPx)) : 0, i = e.some((e) => e.script === "sup") ? .1 * n : .25 * n, a = n * (e.some((e) => e.script === "sub") ? 1.45 : 1.25);
	return [r > 0 ? 0 : i, Math.max(a, r)];
}
function st(e, t) {
	let n = {
		text: new N(),
		line: new N()
	}, r = (e) => {
		ct(e, t, n), e.children.forEach(r);
	};
	return r(e), n;
}
function ct(e, t, { text: n, line: r }) {
	let { opts: i, rowY: a, scaleY: o } = t;
	{
		let { node: c, localX: l, top: u } = e;
		if (c.label.length > 0) {
			let e = Qe(c, i), [t, r] = ot(c.label, i);
			n.box(l - e / 2, u + t, l + e / 2, u + r);
		} else r.box(l - .5, u, l + .5, u + 1);
		let d = at(c, u, i), f = Math.max((a[e.depth + 1] ?? a[e.depth] + i.rowHeight) * o, d + 4);
		if (c.isTriangle) {
			let e = $e(c, i);
			r.polygon([
				{
					x: l,
					y: d
				},
				{
					x: l + e / 2,
					y: f
				},
				{
					x: l - e / 2,
					y: f
				}
			]);
			let [t, a] = ot(c.triangleYield ?? [], i);
			n.box(l - e / 2, f + t, l + e / 2, f + a);
		} else if (c.roof) {
			let t = Math.min(...e.children.map((e) => e.localX - Math.max(e.width, i.minNodeWidth) / 2)), n = Math.max(...e.children.map((e) => e.localX + Math.max(e.width, i.minNodeWidth) / 2));
			r.polygon([
				{
					x: l,
					y: d
				},
				{
					x: n,
					y: f
				},
				{
					x: t,
					y: f
				}
			]);
		} else e.children.forEach((e, t) => {
			let n = c.branchStyles?.[t];
			n?.lineType !== "none" && r.segment({
				x: l,
				y: d
			}, {
				x: e.localX,
				y: e.top
			}, s(n?.widthPt ?? i.branchWidthPt) / 2);
		});
		for (let n of t.domains.get(c.path) ?? []) lt(e, n, t, r);
	}
}
function lt(e, t, n, r) {
	let { opts: i, rowY: a, scaleY: o } = n, c = s(t.paddingPt), l = [], u = (e, t, n, r) => l.push({
		x: e - c,
		y: t - c
	}, {
		x: n + c,
		y: t - c
	}, {
		x: n + c,
		y: r + c
	}, {
		x: e - c,
		y: r + c
	}), d = (e) => {
		if (e.node.label.length > 0) {
			let t = e.node.label.reduce((e, t) => e + I(t, i), 0), n = Math.max(e.top + i.fontSize * 1.25, e.top + L(e.node, i));
			u(e.localX - t / 2, e.top + i.fontSize * .1, e.localX + t / 2, n);
		} else l.push({
			x: e.localX,
			y: e.top - c
		});
		if (e.node.isTriangle) {
			let t = at(e.node, e.top, i), n = Math.max((a[e.depth + 1] ?? a[e.depth] + i.rowHeight) * o, t + 4), r = e.node.triangleYield ? n + i.fontSize * 1.25 : n;
			u(e.localX - e.width / 2, n, e.localX + e.width / 2, r);
		}
		e.children.forEach(d);
	};
	if (d(e), t.shape === "hull") {
		let t = e.node.label.length > 0 ? e.top + i.fontSize * .1 - c - i.fontSize * .6 : e.top - c;
		r.polygon(Ge({
			x: e.localX,
			y: t
		}, l));
		return;
	}
	let f = Math.min(...l.map((e) => e.x)), p = Math.min(...l.map((e) => e.y)), m = Math.max(...l.map((e) => e.x)), h = Math.max(...l.map((e) => e.y));
	if (t.shape === "square") {
		r.box(f, p, m, h);
		return;
	}
	let g = (m - f) * (Math.SQRT2 - 1) / 2, _ = (h - p) * (Math.SQRT2 - 1) / 2;
	r.ellipse(f - g, p - _, m + g, h + _);
}
function ut(e, t, n) {
	let r = n.fontSize;
	return Math.max(P(e.text, t.text, n.siblingGap), P(e.text, t.line, et * r), P(e.line, t.text, et * r), P(e.line, t.line, tt * r));
}
function dt(e, t, n, r, i = e.path) {
	let { opts: a } = r, o = nt(t, it(e, n), r), s = Qe(e, a);
	if (e.isTriangle || Ke(e)) {
		let n = {
			node: e,
			localX: 0,
			width: e.isTriangle ? Math.max(s, $e(e, a)) : s,
			top: o,
			depth: t,
			children: []
		};
		return {
			root: n,
			shape: st(n, r)
		};
	}
	let c = e.children.length - 1, l = e.children.map((n, a) => dt(n, t + 1, e.roof === !0, r, a === c ? i : n.path)), u = {
		text: new N(),
		line: new N()
	}, d = [];
	l.forEach((e, t) => {
		let n = t === 0 ? 0 : Math.max(d[t - 1], ut(u, e.shape, a));
		d.push(n), u.text.add(e.shape.text, n), u.line.add(e.shape.line, n);
	});
	let f = e.children.filter((t, n) => e.branchStyles?.[n]?.lineType !== "none").length, p = d.length - 1;
	if (!e.roof && !it(e, n) && f >= 2 && p > 0) {
		let e = l[0].root.top - o, t = (d[p] - d[0]) / 2;
		if (e > 0) {
			r.needed.set(i, [...r.needed.get(i) ?? [], t / e]);
			let n = Math.max(0, (r.slopes.get(i) ?? 0) * e - t) * 2;
			n > 0 && d.forEach((e, t) => d[t] += n * t / p);
		}
	}
	let m = l.map((e, t) => z(e.root, d[t])), h = (m[0].localX + m[p].localX) / 2, g = {
		node: e,
		localX: 0,
		width: s,
		top: o,
		depth: t,
		children: m.map((e) => z(e, -h))
	}, _ = ft(g, a);
	if (_) return {
		root: _,
		shape: st(_, r)
	};
	let v = {
		text: new N(),
		line: new N()
	};
	return l.forEach((e, t) => {
		v.text.add(e.shape.text, d[t] - h), v.line.add(e.shape.line, d[t] - h);
	}), ct(g, r, v), {
		root: g,
		shape: v
	};
}
function ft(e, t) {
	let r = e.node.label.length > 0 ? t.rowHeight - t.fontSize - t.labelGap : t.rowHeight;
	if (r <= 0 || e.children.length < 2 || e.node.roof) return null;
	let i = !1, a = (e, o, s) => {
		let c = n(e.node), l = s * (r + o * t.rowHeight) - e.localX;
		return c < 0 ? l * s <= 0 ? e : (i = !0, z(e, l)) : {
			...e,
			children: e.children.map((e, t) => t === c ? a(e, o + 1, s) : e)
		};
	}, o = e.children.length - 1, s = e.children.map((e, t) => (t === 0 || t === o) && n(e.node) >= 0 ? a(e, 0, e.localX / r) : e);
	return i ? {
		...e,
		children: s
	} : null;
}
function z(e, t) {
	return {
		...e,
		localX: e.localX + t,
		children: e.children.map((e) => z(e, t))
	};
}
function pt(e, t, n, r, i, a, o = !1) {
	let s = it(e.node, o) ? mt * r.fontSize : 0, c = i[t] + s, l = {
		node: e.node,
		x: e.localX + n,
		y: c,
		...s > 0 && { drop: s },
		width: e.width,
		depth: t,
		rowBelow: i[t + 1] - c,
		children: e.children.map((o) => pt(o, t + 1, n, r, i, a, e.node.roof === !0))
	};
	return a.set(e.node.path, l), l;
}
var mt = .6;
function ht(e, t) {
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
function gt(e, t = {}) {
	let n = {
		...F,
		...t
	}, r = ht(e, n), i = /* @__PURE__ */ new Map();
	for (let t of e.domains ?? []) i.set(t.path, [...i.get(t.path) ?? [], t]);
	let a = {
		opts: n,
		rowY: r,
		scaleY: n.scaleY ?? 1,
		domains: i
	}, o = (t) => {
		let n = {
			...a,
			slopes: t,
			needed: /* @__PURE__ */ new Map()
		};
		return {
			...dt(e, 0, !1, n),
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
	let { root: l, shape: u } = c, d = [u.text.extent(), u.line.extent()].filter((e) => e !== null), f = Math.min(...d.map((e) => e.min)), p = -f, m = /* @__PURE__ */ new Map(), h = pt(l, 0, p, n, r, m), g = Math.max(...d.map((e) => e.max)) - f, _ = 0;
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
function _t(e) {
	return e.op === "Q" ? [e.c, e.to] : e.op === "C" ? [
		e.c1,
		e.c2,
		e.to
	] : [e.to];
}
function vt(e, t) {
	let n = e.v.x * t.v.y - e.v.y * t.v.x;
	if (Math.abs(n) < 1e-9) return;
	let r = ((t.p.x - e.p.x) * t.v.y - (t.p.y - e.p.y) * t.v.x) / n;
	return {
		x: e.p.x + r * e.v.x,
		y: e.p.y + r * e.v.y
	};
}
function B(e, t) {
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
function yt(e, t) {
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
function bt(e, t = {}, n = {}, r = 1, i = 1, a) {
	let o = {
		...F,
		...t
	}, c = e.root.node.paths ?? [];
	if (c.length === 0) return [];
	let l = (e) => G(e, n, r, i), u = (e) => (a ?? ((e, t) => Pt(e, t, o)))(e, l(e).y), d = (e) => e.node.label.length > 0, f = /* @__PURE__ */ new Map(), p = (e) => f.set(e.node, [...f.get(e.node) ?? [], e]), m = c.map((t) => {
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
			}, o = yt(i, t.side);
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
		let h = [B(f[0], u(a[0]))], g = Math.max(6 * c, c + 12);
		for (let e = 1; e < a.length - 1; e++) {
			let t = a[e], n = l(t).y;
			if (d(t)) {
				h.push(B(f[e - 1], n)), m.push(h), h = [B(f[e], u(t))];
				continue;
			}
			let r = vt(f[e - 1], f[e]);
			if (r && Math.hypot(r.x - l(t).x, r.y - n) <= g) h.push(r);
			else {
				let t = B(f[e - 1], n), r = B(f[e], n);
				h.push(t), Math.hypot(r.x - t.x, r.y - t.y) > 1e-6 && h.push(r);
			}
		}
		h.push(B(f[f.length - 1], l(a[a.length - 1]).y)), m.push(h);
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
		let [n, r] = t, i = vt(n.line, r.line), a = Math.max(...m.filter((e) => e.runs.includes(n.run) || e.runs.includes(r.run)).map((e) => s(e.spec.offsetPt)));
		!i || Math.hypot(i.x - l(e).x, i.y - l(e).y) > Math.max(6 * a, a + 12) || (n.run[n.index] = i, r.run[r.index] = i);
	}
	for (let e of m) {
		e.spec.toPath.startsWith(`${e.spec.fromPath}-`) || (e.runs = e.runs.reverse().map((e) => [...e].reverse()));
		let t = e.runs[0], n = e.runs[e.runs.length - 1];
		t && Ct(t, 0, 1, St(e.spec.headFrom, e.widthPx)), n && Ct(n, n.length - 1, -1, St(e.spec.headTo, e.widthPx));
	}
	return m;
}
function xt(e) {
	return 2 * e + 8 / 3;
}
function St(e, t) {
	return e === "none" ? 0 : (e === "arrow" ? .2 * xt(t) : 1.75 * t) + 1;
}
function Ct(e, t, n, r) {
	let i = e[t], a = e[t + n];
	if (!a || r <= 0) return;
	let o = Math.hypot(a.x - i.x, a.y - i.y);
	o <= r * 2 || (e[t] = {
		x: i.x + (a.x - i.x) * r / o,
		y: i.y + (a.y - i.y) * r / o
	});
}
function wt(e, t, n) {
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
function Tt(e) {
	return e.map((e) => `${e.op} ${_t(e).map((e) => `${e.x},${e.y}`).join(" ")}`).join(" ");
}
var V = 3;
function H(e, t, n) {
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
var U = (e, t, n) => ({
	x: e.x + (t.x - e.x) * n,
	y: e.y + (t.y - e.y) * n
});
function Et(e, t, n, r) {
	let i = (e, t, n) => {
		if (t.op === "L" || t.op === "M") return {
			op: t.op,
			to: U(e, t.to, n)
		};
		if (t.op === "Q") {
			let r = U(e, t.c, n);
			return {
				op: "Q",
				c: r,
				to: U(r, U(t.c, t.to, n), n)
			};
		}
		let r = U(e, t.c1, n), i = U(t.c1, t.c2, n), a = U(t.c2, t.to, n), o = U(r, i, n);
		return {
			op: "C",
			c1: r,
			c2: o,
			to: U(o, U(i, a, n), n)
		};
	}, a = (e, t) => {
		if (e.op === "L" || e.op === "M") return {
			op: e.op,
			to: e.to
		};
		if (e.op === "Q") return {
			op: "Q",
			c: U(e.c, e.to, t),
			to: e.to
		};
		let n = U(e.c1, e.c2, t), r = U(e.c2, e.to, t);
		return {
			op: "C",
			c1: U(n, r, t),
			c2: r,
			to: e.to
		};
	}, o = i(e, t, r);
	return n <= 0 ? o : a(o, n / r);
}
function Dt(e) {
	let t = [], n = 0;
	for (let r of e) {
		let e = r[0].to;
		for (let i of r.slice(1)) {
			let r = i.op === "L" ? Math.max(1, Math.ceil(Math.hypot(i.to.x - e.x, i.to.y - e.y) / 4)) : 24, a = e;
			for (let o = 1; o <= r; o++) {
				let s = H(e, i, o / r), c = Math.hypot(s.x - a.x, s.y - a.y);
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
function Ot(e, t, n, r, i) {
	if (t.length === 0) return;
	let a = e.map((e) => Dt([e])).reduce((e, t) => (t.at(-1)?.s ?? 0) > (e.at(-1)?.s ?? 0) ? t : e, []), o = i ? Dt(e) : a;
	if (o.length === 0) return;
	let s = o[o.length - 1].s, c = o.find((e) => e.s >= s / 2) ?? o[o.length - 1];
	i && (c = o.reduce((e, t) => Math.hypot(t.p.x - i.x, t.p.y - i.y) < Math.hypot(e.p.x - i.x, e.p.y - i.y) ? t : e));
	let l = t.reduce((e, t) => e + I(t, r), 0), u = L({
		path: "",
		label: t,
		children: [],
		isTriangle: !1
	}, r), d = Math.max(r.fontSize * 1.1, u), f = i ?? c.p;
	if (n !== "on") {
		let e = {
			x: c.tangent.y,
			y: -c.tangent.x
		};
		(Math.abs(e.y) > 1e-6 ? e.y < 0 : e.x < 0) != (n === "above") && (e = {
			x: -e.x,
			y: -e.y
		});
		let t = Math.abs(e.x) * (l / 2) + Math.abs(e.y) * (d / 2) + V;
		f = {
			x: f.x + e.x * t,
			y: f.y + e.y * t
		};
	}
	return {
		segments: t,
		center: f,
		box: {
			x: f.x - l / 2,
			y: f.y - d / 2,
			w: l,
			h: d
		},
		baselineY: f.y + r.fontSize * .35
	};
}
function kt(e, t) {
	let n = t.x - V, r = t.y - V, i = t.x + t.w + V, a = t.y + t.h + V, o = (e) => e.x > n && e.x < i && e.y > r && e.y < a, s = [];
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
				if (o(H(n, r, a)) !== i) {
					let s = (e - 1) / 48, c = a;
					for (let e = 0; e < 20; e++) {
						let e = (s + c) / 2;
						o(H(n, r, e)) === i ? s = e : c = e;
					}
					t.push((s + c) / 2), i = !i;
				}
			}
			t.push(1);
			let a = o(n);
			for (let i = 0; i + 1 < t.length; i++) {
				if (a) e &&= (s.push(e), null);
				else {
					let a = Et(n, r, t[i], t[i + 1]);
					e ||= [{
						op: "M",
						to: H(n, r, t[i])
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
function At(e) {
	return [{
		x: e.box.x,
		y: e.box.y
	}, {
		x: e.box.x + e.box.w,
		y: e.box.y + e.box.h
	}];
}
function W(e, t, n, r) {
	if (!t) return { runs: e };
	let i = Ot(e, t.segments, t.position, n, r);
	return i ? {
		runs: t.position === "on" ? kt(e, i.box) : e,
		label: i
	} : { runs: e };
}
function jt(e, t, n, r, i, a) {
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
		let l = G(e, n, r, i);
		if (e.node.label.length > 0) {
			let n = K(l.y, t, !0), r = e.node.label.reduce((e, n) => e + I(n, t), 0), i = Math.max(n.labelY + t.fontSize * .25, l.y + L(e.node, t));
			s(l.x - r / 2, l.y + t.fontSize * .1, l.x + r / 2, i);
		} else o.push({
			x: l.x,
			y: l.y - a
		});
		if (e.node.isTriangle) {
			let n = q(e, l.y, t, i), r = e.node.triangleYield ? n.yieldTextY + t.fontSize * .25 : n.baseY;
			s(l.x - e.width / 2, n.baseY, l.x + e.width / 2, r);
		}
		e.children.forEach(c);
	};
	return c(e), o;
}
function Mt(e, t = {}, n = {}, r = 1, i = 1) {
	let a = {
		...F,
		...t
	};
	return (e.root.node.domains ?? []).flatMap((t) => {
		let o = e.nodesByPath.get(t.path);
		if (!o) return [];
		let c = jt(o, a, n, r, i, s(t.paddingPt));
		if (t.shape === "hull") {
			let e = G(o, n, r, i), l = s(t.paddingPt), u = o.node.label.length > 0 ? e.y + a.fontSize * .1 - l - a.fontSize * .6 : e.y - l;
			return [{
				spec: t,
				kind: "polygon",
				points: Ge({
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
function Nt(e) {
	return e.kind === "polygon" ? e.points : [{
		x: e.box.x,
		y: e.box.y
	}, {
		x: e.box.x + e.box.w,
		y: e.box.y + e.box.h
	}];
}
function G(e, t, n = 1, r = 1) {
	let i = t[e.node.path];
	return {
		x: (e.x + (i?.dx ?? 0)) * n,
		y: (e.y + (i?.dy ?? 0)) * r + R(e, r)
	};
}
function K(e, t, n = !0) {
	let r = n ? e + t.fontSize : e;
	return {
		topY: e,
		labelY: r,
		childEdgeY: n ? r + t.labelGap : e
	};
}
function Pt(e, t, n) {
	let { childEdgeY: r } = K(t, n, e.node.label.length > 0), i = L(e.node, n);
	return i > 0 ? Math.max(r, t + i + n.labelGap) : r;
}
function q(e, t, n, r = 1) {
	let i = Pt(e, t, n), a = Math.max(t + e.rowBelow * r - R(e, r), i + It);
	return {
		apexY: i,
		baseY: a,
		yieldTextY: a + n.fontSize
	};
}
function Ft(e, t, n, r = 1, i = 1, a) {
	let o = G(e, t, r, i), s = q(e, o.y, n, i), c = Infinity, l = -Infinity;
	for (let a of e.children) {
		let e = G(a, t, r, i).x, o = Math.max(a.width, n.minNodeWidth) / 2;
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
var It = 4;
function Lt(e, t, n) {
	return r(e.root, n.branchWidthPt, (e) => e in t);
}
var Rt = 4, zt = .5, Bt = 7, J = /* @__PURE__ */ new Map();
function Vt(e, t) {
	let n = J.get(e);
	if (n) return n;
	let r = t();
	return J.size >= 500 && J.delete(J.keys().next().value), J.set(e, r), r;
}
var Y = (e) => `${e.x},${e.y}`, Ht = /* @__PURE__ */ new WeakMap();
function Ut(e) {
	let t = Ht.get(e);
	return t === void 0 && (t = [
		e.minX,
		e.maxX,
		e.boxes.map((e) => `${e.x1},${e.y1},${e.x2},${e.y2}`).join(";"),
		e.segments.map((e) => `${e.a.x},${e.a.y},${e.b.x},${e.b.y}`).join(";")
	].join("|"), Ht.set(e, t)), t;
}
var X = 340 * Math.PI / 180, Wt = .6;
function Gt(e, t) {
	let n = Math.max(e.lambda, .001);
	return e.theta / (1 - n * (1 - Math.exp(-1 / n))) * (t - n * (1 - Math.exp(-t / n)));
}
function Kt(e, t) {
	let n = [{
		x: 0,
		y: 0
	}], r = 0, i = 0;
	for (let a = 0; a < t; a++) {
		let o = Gt(e, (a + .5) / t);
		r += Math.cos(o) / t, i += Math.sin(o) / t, n.push({
			x: r,
			y: i
		});
	}
	return n;
}
function qt(e, t, n) {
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
function Z(e, t, n, r = 96) {
	let i = Kt(n, r), { map: a } = qt(e, t, i);
	return i.map(a);
}
function Jt(e, t, n) {
	return Z(e, t, n, 96)[48];
}
function Yt(e) {
	let t = 0;
	for (let n = 1; n < e.length; n++) t += Math.hypot(e[n].x - e[n - 1].x, e[n].y - e[n - 1].y);
	return t;
}
function Xt(e, t) {
	return Math.min(.3, e / (4 * Math.max(1, t)));
}
function Zt(e, t, n, r) {
	let i = {
		theta: n,
		lambda: .15
	};
	for (let a = 0; a < 2; a++) i = {
		theta: n,
		lambda: Xt(Yt(Z(e, t, i, 32)), r)
	};
	return i;
}
function Qt(e, t, n) {
	let r = Math.max(2, Math.ceil(Math.abs(n.theta) / (Math.PI / 4))), i = Kt(n, r * 24), { rot: a, scale: o, map: s } = qt(e, t, i), c = o / r, l = [];
	for (let o = 0; o < r; o++) {
		let u = Gt(n, o / r) + a, d = Gt(n, (o + 1) / r) + a, f = Math.abs(d - u), p = f < 1e-6 ? c / 3 : 4 / 3 * c * Math.tan(f / 4) / f, m = o === 0 ? e : s(i[o * 24]), h = o === r - 1 ? t : s(i[(o + 1) * 24]);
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
function $t(e, t, n) {
	return `M ${e.x},${e.y}` + Qt(e, t, n).map((e) => ` C ${e.c1.x},${e.c1.y} ${e.c2.x},${e.c2.y} ${e.to.x},${e.to.y}`).join("");
}
function en(e, t, n, r) {
	return Vt(`fit|${Y(e)}|${Y(t)}|${Y(n)}|${r.theta}|${r.lambda}`, () => tn(e, t, n, r));
}
function tn(e, t, n, r) {
	let i = t.x - e.x, a = t.y - e.y, o = i * i + a * a;
	if (o < 1e-9) return r;
	let s = n.x - e.x, c = n.y - e.y, l = (s * i + c * a) / o, u = (c * i - s * a) / o, d = (e, t, n) => {
		let i = Kt({
			theta: e,
			lambda: t
		}, n), a = i[n / 2], o = i[n], s = o.x * o.x + o.y * o.y, c = (a.x * o.x + a.y * o.y) / s, d = (a.y * o.x - a.x * o.y) / s;
		return (c - l) ** 2 + (d - u) ** 2 + 1e-5 * ((e - r.theta) ** 2 + (t - r.lambda) ** 2);
	}, f = {
		theta: r.theta,
		lambda: r.lambda,
		c: d(r.theta, r.lambda, 48)
	}, p = 4 * Math.PI / 180;
	for (let e = -X; e <= X + 1e-9; e += p) for (let t = 0; t <= .600000001; t += .05) {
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
			let r = Math.max(-X, Math.min(X, f.theta + t)), i = Math.max(0, Math.min(Wt, f.lambda + n)), a = d(r, i, 96);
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
function nn(e, t, n, r, i = 1, a = 1) {
	let o = t.nodesByPath.get(e);
	if (!o) return {
		x: 0,
		y: 0
	};
	let s = [], c = Infinity, l = -Infinity, u = (e) => {
		let t = G(e, n, i, a), o = e.node.label.length > 0, d = K(t.y, r, o), f = t.x - e.width / 2, p = t.x + e.width / 2;
		if (c = Math.min(c, f), l = Math.max(l, p), e.children.length === 0) {
			let n = o ? Math.max(d.labelY, t.y + L(e.node, r)) : t.y;
			if (e.node.isTriangle) {
				let i = q(e, t.y, r, a);
				n = e.node.triangleYield ? i.yieldTextY : i.baseY;
			}
			let i = e.node.isTriangle ? e.width : e.node.label.reduce((e, t) => e + I(t, r), 0);
			s.push({
				left: f,
				right: p,
				textLeft: t.x - i / 2 - 2,
				textRight: t.x + i / 2 + 2,
				bottom: n
			});
		}
		e.children.forEach(u);
	};
	u(o);
	let d = o.children.length > 0 || o.node.isTriangle, f = (c + l) / 2;
	if (!d) return {
		x: f,
		y: s[0].bottom + Bt
	};
	let p = (e, t) => ({
		x: f,
		y: t + Rt + r.fontSize * e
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
		return p(a === void 0 ? 1 : zt, c);
	}
	let m = (e) => f < e.left ? e.left - f : f > e.right ? f - e.right : 0, h = Math.min(...s.map(m));
	return p(zt, Math.max(...s.filter((e) => m(e) === h).map((e) => e.bottom)));
}
function rn(e, t) {
	let n = e.some((e) => e.script === "math"), r = 0;
	return e.map((e) => {
		let i = !n && (e.script === "sub" || e.script === "sup") ? t.measureText(e.text, t.fontSize * .68, t.font?.css) : I(e, t), a = {
			left: r,
			width: i
		};
		return r += i, a;
	});
}
function an(e, t, n, r, i, a = 1, o = 1) {
	let s = n.nodesByPath.get(e);
	if (!s) return;
	let c = G(s, r, a, o), l = s.node.label.findIndex((e) => e.anchor === t), u = l >= 0 ? s.node.label : s.node.triangleYield ?? [], d = l >= 0 ? l : u.findIndex((e) => e.anchor === t);
	if (d < 0) return;
	let f = l >= 0 ? K(c.y, i, !0).labelY : q(s, c.y, i, o).yieldTextY, p = rn(u, i), m = p.reduce((e, t) => e + t.width, 0), h = u[d], g = Math.min(d + (h.anchorSpan ?? 1), u.length) - 1, _ = c.x - m / 2 + (p[d].left + p[g].left + p[g].width) / 2, v = f + (u.slice(d, g + 1).some((e) => e.script === "sub") ? i.fontSize * .28 : 0);
	return h.script === "math" && i.measureMath && l >= 0 && (v = Math.max(v, c.y + L(s.node, i))), {
		x: _,
		y: v + Bt
	};
}
var on = (e, t) => `${e}@${t}`, sn = (e) => `${e}@mid`;
function cn(e, t, n, r, i, a = 1, o = 1) {
	let s = (s, c) => {
		let l = c === "from" ? e.fromAnchor : e.toAnchor, u = l !== void 0 && an(s, l, t, n, r, a, o) || nn(s, t, n, r, a, o), d = i[on(e.id, c)];
		return d ? {
			x: u.x + d.dx * a,
			y: u.y + d.dy * o
		} : u;
	};
	return {
		from: s(e.fromPath, "from"),
		to: s(e.toPath, "to")
	};
}
function ln(e, t) {
	let n = t.x - e.x, r = t.y - e.y, i = Math.max(70, Math.abs(r) * .75, Math.abs(n) * .35);
	return {
		x: (e.x + t.x) / 2,
		y: (e.y + t.y) / 2 + i
	};
}
function un(e, t) {
	let n = ln(e, t), r = Math.atan2(t.y - n.y, t.x - n.x) - Math.atan2(n.y - e.y, n.x - e.x);
	for (; r > Math.PI;) r -= 2 * Math.PI;
	for (; r < -Math.PI;) r += 2 * Math.PI;
	return r;
}
function dn(e, t, n) {
	return Zt(e, t, un(e, t), n);
}
var fn = 24;
function pn(e, t) {
	return {
		x: (e.x + t.x) / 2,
		y: Math.max(e.y, t.y) + fn
	};
}
function mn(e, t, n = 1, r = 1) {
	let i = t[sn(e)];
	if (i) return i;
	let a = t[e];
	return a ? {
		dx: a.dx / 2 / n,
		dy: a.dy / 2 / r
	} : void 0;
}
function hn(e, t, n, r, i, a, o, s = 1, c = 1) {
	if (t === "square") {
		let o = a ? On(n, r, a) : pn(n, r), s = i[e], c = {
			x: o.x + (s?.dx ?? 0),
			y: o.y + (s?.dy ?? 0)
		};
		return {
			shape: t,
			bend: c,
			handle: c,
			handleKey: e
		};
	}
	let l = a ? kn(n, r, a, o) : dn(n, r, o), u = Jt(n, r, l), d = sn(e), f = mn(e, i, s, c);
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
		curve: en(n, r, p, l),
		handle: p,
		handleKey: d
	};
}
function gn(e, n, r, i = 1, a = 1) {
	let o = [], s = [], c = (e, t, n) => ({
		x1: e - t / 2,
		y1: n - r.fontSize * .75,
		x2: e + t / 2,
		y2: n + r.fontSize * .25
	});
	for (let l of e.nodesByPath.values()) {
		let e = G(l, n, i, a), u = l.node.label.length > 0, d = K(e.y, r, u), f = L(l.node, r);
		if (u) {
			let t = l.node.label.reduce((e, t) => e + I(t, r), 0), n = c(e.x, t, d.labelY);
			f > 0 && (n.y2 = Math.max(n.y2, e.y + f)), o.push(n);
		}
		if (l.node.isTriangle) {
			let n = q(l, e.y, r, a), i = {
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
			let { apex: e, left: t, right: o } = Ft(l, n, r, i, a);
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
	for (let { from: t, to: o } of Lt(e, n, r)) {
		let e = G(t, n, i, a);
		s.push({
			a: {
				x: e.x,
				y: Pt(t, e.y, r)
			},
			b: G(o, n, i, a)
		});
	}
	return {
		boxes: o,
		segments: s,
		minX: 0,
		maxX: e.width * i
	};
}
function _n(e, t, n) {
	let r = n.x - t.x, i = n.y - t.y, a = r * r + i * i, o = a === 0 ? 0 : Math.max(0, Math.min(1, ((e.x - t.x) * r + (e.y - t.y) * i) / a));
	return Math.hypot(e.x - (t.x + o * r), e.y - (t.y + o * i));
}
function vn(e, t, n, r, i, a, o = 1, s = 1) {
	if (e.length === 0) return [];
	let c = gn(t, n, r, o, s), l = t.height * s, u = (e, t, n) => hn(e.id, d(e.tag, i, r.branchWidthPt).shape, t, n, a, c, l, o, s), f = e.map((e) => {
		let { from: c, to: l } = cn(e, t, n, r, a, o, s);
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
	})), m = bt(t, r, n, o, s).flatMap((e) => e.runs.flatMap((t) => p(t, e.widthPx / 2))), h = (e) => p(wn(e.from, e.to, e.route), e.style.widthPx / 2);
	for (let e of f.keys()) for (let t of ["to", "from"]) {
		let n = f[e], i = t === "to" ? n.style.headTo : n.style.headFrom;
		if (i === "none" || a[on(n.connector.id, t)]) continue;
		let o = [...m, ...f.flatMap((t, n) => n === e ? [] : h(t))];
		if (o.length === 0) continue;
		let s = n[t], l = (e) => {
			let n = wn(e.from, e.to, e.route), r = t === "to" ? [...n].reverse() : n, i = e[t], a = r.find((e) => Math.hypot(e.x - i.x, e.y - i.y) > 1) ?? r[r.length - 1], o = Math.hypot(i.x - a.x, i.y - a.y) || 1;
			return {
				x: (i.x - a.x) / o,
				y: (i.y - a.y) / o
			};
		};
		if (l(n).y > -.5) continue;
		let d = yn(i, n.style.widthPx), p = d.width / 2, g = Math.max(s.y - r.fontSize, ...c.boxes.filter((e) => e.y2 <= s.y && e.x1 < s.x + p && e.x2 > s.x - p).map((e) => e.y2 - r.fontSize * .25 + r.fontSize * .1 + d.ahead)), _ = (e) => {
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
		let y = f[e], b = l(y), x = y[t], ee = y.style.widthPx / 2, S = d.behind + xt(y.style.widthPx), C = (e) => e.some((e) => {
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
			if (C(h(n))) for (let e = 1; e <= 2 * S; e++) {
				let n = i(e);
				if (!C(h(n))) {
					f[t] = n;
					break;
				}
			}
		}
	}
	return f;
}
function yn(e, t) {
	if (e === "arrow") {
		let e = xt(t);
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
function bn(e, t, n, r, i, a, o = 1, c = 1) {
	let l = {
		minX: 0,
		minY: 0,
		maxX: e.width * o,
		maxY: e.height * c
	}, u = (e, t) => {
		l.minX = Math.min(l.minX, e.x - t), l.maxX = Math.max(l.maxX, e.x + t), l.minY = Math.min(l.minY, e.y - t), l.maxY = Math.max(l.maxY, e.y + t);
	};
	for (let t of bt(e, n, r, o, c)) {
		let e = 6 + t.widthPx * 2, r = W(t.runs.map((e) => wt(e, !1, t.widthPx)), t.spec.label, n).label;
		r && At(r).forEach((e) => u(e, 2));
		for (let n of t.runs.flat()) l.minX = Math.min(l.minX, n.x - e), l.maxX = Math.max(l.maxX, n.x + e), l.minY = Math.min(l.minY, n.y - e), l.maxY = Math.max(l.maxY, n.y + e);
	}
	for (let t of Mt(e, n, r, o, c)) {
		let e = t.spec.line ? s(t.spec.line.widthPt) : 0;
		for (let n of Nt(t)) l.minX = Math.min(l.minX, n.x - e), l.maxX = Math.max(l.maxX, n.x + e), l.minY = Math.min(l.minY, n.y - e), l.maxY = Math.max(l.maxY, n.y + e);
	}
	for (let { from: s, to: d, route: f, style: p } of vn(t, e, r, n, i, a, o, c)) {
		let e = p.label, t = W([Sn(s, d, f)], e, n, Cn(s, d, f)).label;
		t && At(t).forEach((e) => u(e, 2));
		for (let e of wn(s, d, f)) l.minX = Math.min(l.minX, e.x - 6), l.maxX = Math.max(l.maxX, e.x + 6), l.minY = Math.min(l.minY, e.y - 6), l.maxY = Math.max(l.maxY, e.y);
	}
	return l;
}
function xn(e, t, n) {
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
function Sn(e, t, n) {
	return n.shape === "square" ? [
		{
			op: "M",
			to: e
		},
		{
			op: "L",
			to: {
				x: e.x,
				y: n.bend.y
			}
		},
		{
			op: "L",
			to: {
				x: t.x,
				y: n.bend.y
			}
		},
		{
			op: "L",
			to: t
		}
	] : [{
		op: "M",
		to: e
	}, ...Qt(e, t, n.curve).map((e) => ({
		op: "C",
		c1: e.c1,
		c2: e.c2,
		to: e.to
	}))];
}
function Cn(e, t, n) {
	return n.shape === "square" ? {
		x: (e.x + t.x) / 2,
		y: n.bend.y
	} : void 0;
}
function wn(e, t, n) {
	return n.shape === "square" ? xn(e, t, n.bend.y) : Z(e, t, n.curve);
}
function Tn(e, t, n, r, i = 2) {
	let a = 0;
	for (let o of e) Math.hypot(o.x - t.x, o.y - t.y) < 8 || Math.hypot(o.x - n.x, o.y - n.y) < 8 || (r.boxes.some((e) => o.x > e.x1 - i && o.x < e.x2 + i && o.y > e.y1 - i && o.y < e.y2 + i) || r.segments.some((e) => o.x > Math.min(e.a.x, e.b.x) - i - 1 && o.x < Math.max(e.a.x, e.b.x) + i + 1 && o.y > Math.min(e.a.y, e.b.y) - i - 1 && o.y < Math.max(e.a.y, e.b.y) + i + 1 && _n(o, e.a, e.b) < i + 1)) && a++;
	return a;
}
function En(e, t) {
	return t.minX === void 0 || t.maxX === void 0 ? 0 : Math.max(0, t.minX - Math.min(...e.map((e) => e.x)), Math.max(...e.map((e) => e.x)) - t.maxX);
}
var Dn = 6;
function On(e, t, n) {
	let r = pn(e, t), i = r, a = Infinity;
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
		}, c = Tn(xn(e, t, s.y), e, t, n, Dn);
		c < a && (i = s, a = c);
	}
	return i;
}
function kn(e, t, n, r) {
	return Vt(`clear|${Y(e)}|${Y(t)}|${r}|${Ut(n)}`, () => An(e, t, n, r));
}
function An(e, t, n, r) {
	let i = un(e, t), a = Zt(e, t, i, r), o = Infinity, s = Infinity, c = Math.PI / 180, l = [i];
	for (let e = -340; e <= 340; e += 5) l.push(e * c);
	for (let u of l) {
		let l = Zt(e, t, u, r), d = Z(e, t, l), f = Tn(d, e, t, n), p = Math.abs(u - i) / (10 * c) + En(d, n) / 24;
		(f < o || f === o && p < s) && (a = l, o = f, s = p);
	}
	return a;
}
function jn(e, t, n = {}, r = /* @__PURE__ */ new Map(), i = 1, a = 1) {
	let o = {
		...F,
		...n
	};
	return vn(t, e, {}, o, r, {}, i, a).map(({ connector: e, from: t, to: n, style: r, route: i }) => {
		let a = i.shape === "square" ? `M ${t.x},${t.y} L ${t.x},${i.bend.y} L ${n.x},${i.bend.y} L ${n.x},${n.y}` : $t(t, n, i.curve), s = W([Sn(t, n, i)], r.label, o, Cn(t, n, i));
		return {
			connector: e,
			from: t,
			to: n,
			d: a,
			pieces: r.label?.position === "on" ? s.runs.map(Tt) : [a],
			style: r,
			...s.label && { label: s.label }
		};
	});
}
function Mn(e, t = {}, n = 1, r = 1) {
	let i = {
		...F,
		...t
	};
	return bt(e, i, {}, n, r).map(({ spec: e, runs: t, widthPx: n }) => {
		let r = W(t.map((t) => wt(t, e.lineType === "wavy", n)), e.label, i);
		return {
			spec: e,
			pieces: r.runs.map(Tt),
			widthPx: n,
			...r.label && { label: r.label }
		};
	});
}
function Nn(e, t = {}, n = 1, r = 1) {
	return Mt(e, {
		...F,
		...t
	}, {}, n, r);
}
function Pn(e, t = {}, n = 1, r = 1) {
	return Ft(e, {}, {
		...F,
		...t
	}, n, r);
}
function Fn(e, t, n = {}, r = /* @__PURE__ */ new Map(), i = 1, a = 1) {
	return bn(e, t, {
		...F,
		...n
	}, {}, r, {}, i, a);
}
var In = 12, Ln = {
	css: ["\"Times New Roman\""],
	cjkCss: [
		"\"Yu Mincho\"",
		"\"YuMincho\"",
		"\"Hiragino Mincho ProN\""
	],
	latin: "Times New Roman",
	eastAsia: "Yu Mincho",
	generic: "serif"
}, Rn = {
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
], zn = [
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
function Bn(e) {
	let t = e.replace(/\s+/g, "").toLowerCase();
	return zn.find((e) => e.family.replace(/\s+/g, "").toLowerCase() === t);
}
var Vn = (e) => `"${e.replace(/["\\]/g, "")}"`, $ = (e) => e === "serif" || e === "sans";
function Hn(e = {}) {
	let t = e.face && !$(e.face) ? Bn(e.face) : void 0, n = e.face === "sans" || t?.generic === "sans-serif" ? Rn : Ln, r = t?.family ?? (e.face && !$(e.face) ? e.face : n.latin), i = e.face && !$(e.face) ? [Vn(r), ...n.css] : n.css, a = e.cjkFace === "sans" ? Rn : e.cjkFace === "serif" ? Ln : void 0, o = e.cjkFace && !$(e.cjkFace) ? [Vn(e.cjkFace)] : (a ?? n).cjkCss, s = e.cjkFace && !$(e.cjkFace) ? e.cjkFace : (a ?? n).eastAsia, c = t?.generic ?? n.generic, l = {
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
function Un(e, t = {}) {
	let n = Hn(t), r = (t.sizePt ?? 12) / 12, i = {
		...e,
		font: n
	};
	return r !== 1 && (i.fontSize = e.fontSize * r, i.rowHeight = e.rowHeight * r, i.siblingGap = e.siblingGap * r, i.minNodeWidth = e.minNodeWidth * r, i.labelGap = e.labelGap * r, i.triangleHeight = e.triangleHeight * r), i;
}
var Wn = "0.5.0";
export { zn as BUNDLED_FONTS, Je as DEFAULT_FONT_FAMILY, In as DEFAULT_FONT_SIZE_PT, h as ParseError, Un as applyFontStyle, jn as arrowDrawings, r as branchLines, t as branchStyleOf, Bn as bundledFont, c as dashArray, F as defaultLayoutOptions, ee as detectConnectors, Nn as domainShapes, R as dropShift, Fn as figureBounds, Hn as labelFont, gt as layoutTree, He as parseDocument, Ue as parseTree, Mn as pathLines, d as resolveLineStyle, Pn as roofTriangle, Wn as version };
