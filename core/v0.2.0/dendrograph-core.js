/*! dendrograph-core | MIT License | https://github.com/mugeikug/dendrograph */
function e(e, t) {
	let n = [...t.filter((e) => e.tag === void 0), ...t.filter((e) => e.tag !== void 0)], r = (e) => {
		let t = e.isTriangle ? 1 : e.children.length, i = Array.from({ length: t }, () => ({}));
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
	if (e.label.length > 0 || e.isTriangle || e.children.length < 2) return -1;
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
var i = class extends Error {
	position;
	messageEn;
	constructor(e, t, n) {
		super(e), this.name = "ParseError", this.messageEn = t, this.position = n;
	}
}, a = /[\s[\]]/;
function o(e) {
	let t = [], n = /([_^])(\{[^}]*\}|\S+)|\\(it|bf)\{([^}]*)\}/g, r = 0, i;
	for (; i = n.exec(e);) {
		if (i.index > r && t.push({
			text: e.slice(r, i.index),
			script: "normal"
		}), i[1]) {
			let e = i[1], n = i[2];
			n.startsWith("{") && n.endsWith("}") && (n = n.slice(1, -1)), n.length > 0 && t.push({
				text: n,
				script: e === "_" ? "sub" : "sup"
			});
		} else {
			let e = i[4];
			e.length > 0 && t.push({
				text: e,
				script: i[3] === "it" ? "italic" : "bold"
			});
		}
		r = n.lastIndex;
	}
	return r < e.length && t.push({
		text: e.slice(r),
		script: "normal"
	}), t;
}
function s(e) {
	let t = [], n = 0, r = 0, i = (r) => {
		if (r <= n) return;
		let i = e.slice(n, r).replace(/\\\$/g, "$");
		t.push(...o(i));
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
			i(r), t.push({
				text: e.slice(s, l),
				script: "math",
				display: a
			}), r = l + o.length, n = r;
			continue;
		}
		r++;
	}
	return i(e.length), t;
}
function c(e) {
	for (; e.pos < e.input.length && /\s/.test(e.input[e.pos]);) e.pos++;
}
function l(e) {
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
			for (; e.pos < e.input.length && n > 0;) e.input[e.pos] === "{" ? n++ : e.input[e.pos] === "}" && n--, e.pos++;
			if (n > 0) throw new i("\"{\" に対応する \"}\" がありません", "\"{\" has no matching \"}\"", t);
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
		if (a.test(t)) break;
		e.pos++;
	}
	return e.input.slice(t, e.pos);
}
function u(e) {
	if (e.length < 2 || e[0] !== "{" || e[e.length - 1] !== "}") return e;
	let t = 0;
	for (let n = 0; n < e.length; n++) if (e[n] === "{") t++;
	else if (e[n] === "}" && (t--, t === 0)) return n === e.length - 1 ? e.slice(1, -1) : e;
	return e;
}
function d(e) {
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
			arrowTag: u(e.slice(n + 1))
		};
	}
	return { rest: e.replace(/\\~/g, "~") };
}
var f = ["△", "▲"];
function p(e, t) {
	let { rest: n, arrowTag: r } = d(e), i = n, a = !1;
	if (t) {
		for (let e of f) if (i.endsWith(e)) {
			a = !0, i = i.slice(0, -e.length);
			break;
		}
		!a && i.endsWith("!") && i.length > 1 && (a = !0, i = i.slice(0, -1));
	}
	return i = u(i), {
		rest: i,
		isTriangle: a,
		arrowTag: r
	};
}
function m(e) {
	let t = /^@(?:\{([^{}]*)\}|([^\s[\]{}\\@]+))/.exec(e.input.slice(e.pos, e.pos + 200));
	if (!t) {
		if (e.input[e.pos] !== "@") return;
		throw new i("\"]@\" の後に名前(番号など)が必要です", "A name (such as a number) is needed after \"]@\"", e.pos);
	}
	return e.pos += t[0].length, (t[1] ?? t[2]).trim();
}
function h(e, t) {
	if (e.input[e.pos] !== "[") throw new i("\"[\" が必要です", "\"[\" expected", e.pos);
	e.pos++;
	let n = /\s/.test(e.input[e.pos] ?? "");
	c(e);
	let { rest: r, isTriangle: a, arrowTag: o } = p(n ? "" : l(e), !0), u = s(r);
	if (c(e), a) {
		let n = 1, r = e.pos;
		for (; e.pos < e.input.length && n > 0;) {
			let t = e.input[e.pos];
			if (t === "[") n++;
			else if (t === "]" && (n--, n === 0)) break;
			e.pos++;
		}
		if (e.input[e.pos] !== "]") throw new i("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		let a = e.input.slice(r, e.pos).trim().replace(/\s+/g, " ");
		e.pos++;
		let c = m(e);
		return {
			path: t,
			label: u,
			children: [],
			isTriangle: !0,
			triangleYield: a.length > 0 ? s(a) : void 0,
			arrowTag: o,
			...c !== void 0 && { branchTag: c }
		};
	}
	let d = [];
	for (;;) {
		if (c(e), e.pos >= e.input.length) throw new i("\"]\" が閉じられていません", "A closing \"]\" is missing", e.pos);
		if (e.input[e.pos] === "]") {
			e.pos++;
			break;
		}
		if (e.input[e.pos] === "[") d.push(h(e, `${t}-${d.length}`));
		else {
			let n = e.pos, r = l(e);
			if (r.length === 0) throw new i(`予期しない文字です: "${e.input[e.pos]}"`, `Unexpected character: "${e.input[e.pos]}"`, n);
			let { rest: a, arrowTag: o } = p(r, !1);
			d.push({
				path: `${t}-${d.length}`,
				label: s(a),
				children: [],
				isTriangle: !1,
				arrowTag: o
			});
		}
	}
	let f = m(e);
	return {
		path: t,
		label: u,
		children: d,
		isTriangle: !1,
		arrowTag: o,
		...f !== void 0 && { branchTag: f }
	};
}
var g = /\\linestyle\s*\[\s*(\w+)\s*,\s*(\w+)\s*,\s*(\w+)\s*,\s*([\d.]+)\s*pt\s*,\s*(\w+)\s*\]\s*\{([^}]*)\}/y, _ = ["curve", "square"], v = ["arrow", "none"], y = [
	"solid",
	"dashed",
	"dotted"
];
function b(e, t, n, r, a) {
	if (!t.includes(e)) throw new i(`\\linestyle の${n}は ${t.join(" / ")} のいずれかである必要があります: "${e}"`, `The ${r} in \\linestyle must be one of ${t.join(" / ")}: "${e}"`, a);
	return e;
}
function x(e) {
	g.lastIndex = e.pos;
	let t = g.exec(e.input);
	if (!t) return null;
	let n = e.pos, [, r, i, a, o, s, c] = t, l = {
		shape: b(r, _, "形状(1番目)", "shape (1st)", n),
		headTo: b(i, v, "to側マーカー(2番目)", "to-marker (2nd)", n),
		headFrom: b(a, v, "from側マーカー(3番目)", "from-marker (3rd)", n),
		widthPt: Number.parseFloat(o),
		lineType: b(s, y, "線種(5番目)", "line type (5th)", n)
	};
	return e.pos = g.lastIndex, {
		tag: c,
		spec: l
	};
}
var S = /\\treesize\s*\[([^[\]]*)\]/y, C = /\\branchstyle((?:\s*\[[^[\]]*\])+)(?:\s*\{([^{}]*)\})?/y, w = /^(\d+(?:\.\d+)?|\.\d+)\s*%$/, T = /^(\d+(?:\.\d+)?|\.\d+)\s*pt$/, E = [...y, "none"];
function D(e) {
	S.lastIndex = e.pos;
	let t = S.exec(e.input);
	if (!t) return null;
	let n = t[1].split(",").map((e) => e.trim()).map((t) => {
		if (t === "") return;
		let n = Number(w.exec(t)?.[1]) / 100;
		if (n > 0) return n;
		throw new i(`\\treesize には 80% のように0より大きい割合を書いてください: "${t}"`, `\\treesize takes percentages above 0, such as 80%: "${t}"`, e.pos);
	});
	if (n.length > 2) throw new i("\\treesize に書けるのは [縦, 横] の2つまでです", "\\treesize takes at most two values: [height, width]", e.pos);
	e.pos = S.lastIndex;
	let r = {};
	return n[0] !== void 0 && (r.height = n[0]), n[1] !== void 0 && (r.width = n[1]), r;
}
function O(e, t) {
	let n = {};
	for (let r of e.split(",").map((e) => e.trim())) {
		if (r === "") continue;
		let e = Number(T.exec(r)?.[1]);
		if (e > 0 && n.widthPt === void 0) n.widthPt = e;
		else if (E.includes(r) && n.lineType === void 0) n.lineType = r;
		else throw new i(`\\branchstyle の [ ] には、太さ(2pt など)と線種(${E.join(" / ")})を1つずつ書けます: "${r}"`, `Each [ ] in \\branchstyle takes one width (such as 2pt) and one line type (${E.join(" / ")}): "${r}"`, t);
	}
	return n;
}
function k(e) {
	C.lastIndex = e.pos;
	let t = C.exec(e.input);
	if (!t) return null;
	let n = [...t[1].matchAll(/\[([^[\]]*)\]/g)].map((t) => O(t[1], e.pos));
	return e.pos = C.lastIndex, t[2] === void 0 ? { specs: n } : {
		specs: n,
		tag: t[2].trim()
	};
}
function A(t) {
	let n = {
		input: t,
		pos: 0
	};
	if (c(n), n.pos >= n.input.length) throw new i("入力が空です", "The input is empty", n.pos);
	let r = h(n, "0"), a = /* @__PURE__ */ new Map(), o = [], s = {};
	for (;;) {
		c(n);
		let e = x(n);
		if (e) {
			a.set(e.tag, e.spec);
			continue;
		}
		let t = D(n);
		if (t) {
			Object.assign(s, t);
			continue;
		}
		let r = k(n);
		if (!r) break;
		o.push(r);
	}
	if (n.pos < n.input.length) {
		let e = n.input.slice(n.pos, n.pos + 20);
		throw new i(`余分な文字があります: "${e}"`, `Unexpected text after the tree: "${e}"`, n.pos);
	}
	return e(r, o), {
		tree: r,
		lineStyles: a,
		treeSize: s,
		branchWidthPt: o.filter((e) => e.tag === void 0 && e.specs.length === 1 && e.specs[0].widthPt !== void 0).at(-1)?.specs[0].widthPt
	};
}
function j(e) {
	return A(e).tree;
}
function M(e) {
	return e.isTriangle || e.children.length === 0;
}
function N(e) {
	return e ? e.map((e) => e.text).join("") : "";
}
var P = {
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
function F(e) {
	return (e ?? []).some((e) => e.script === "math");
}
function I(e, t) {
	return e.script === "math" && t.measureMath ? t.measureMath(e.text, e.display ?? !1, t.fontSize).widthPx : t.measureText(e.text, t.fontSize);
}
function L(e, t) {
	return e.reduce((e, n) => e + I(n, t), 0);
}
function R(e, t) {
	if (e.label.length === 0) return 0;
	let n = F(e.label) ? L(e.label, t) : t.measureText(N(e.label), t.fontSize);
	return Math.max(t.minNodeWidth, n + 12);
}
function z(e, t) {
	let n = e.triangleYield ?? [], r = F(n) ? L(n, t) : t.measureText(N(n), t.fontSize);
	return Math.max(t.minNodeWidth, r + 12);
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
function V(e) {
	let t = e.labelGap + e.triangleHeight + e.fontSize * 1.3;
	return Math.max(1, Math.ceil(t / e.rowHeight));
}
function H(e, t, n) {
	let r = 0, i = Math.min(e.right.length, t.left.length);
	for (let a = 0; a < i; a++) {
		let i = e.right[a] + n - t.left[a];
		i > r && (r = i);
	}
	let a = Math.max(e.left.length, r === 0 ? t.left.length : r + t.left.length);
	for (let n = 0; n < a; n++) {
		let i = n < t.left.length ? t.left[n] + r : void 0, a = n < t.right.length ? t.right[n] + r : void 0;
		i !== void 0 && (e.left[n] = e.left[n] === void 0 ? i : Math.min(e.left[n], i)), a !== void 0 && (e.right[n] = e.right[n] === void 0 ? a : Math.max(e.right[n], a));
	}
	return r;
}
function U(e, t) {
	let n = R(e, t);
	if (e.isTriangle) {
		let r = z(e, t), i = {
			node: e,
			localX: 0,
			width: Math.max(n, r),
			children: []
		}, a = [-n / 2], o = [n / 2];
		for (let e = 0; e < V(t); e++) a.push(-r / 2), o.push(r / 2);
		return {
			root: i,
			contours: {
				left: a,
				right: o
			}
		};
	}
	if (M(e)) return {
		root: {
			node: e,
			localX: 0,
			width: n,
			children: []
		},
		contours: {
			left: [-n / 2],
			right: [n / 2]
		}
	};
	let r = n, i = e.children.map((e) => U(e, t)), a = {
		left: [],
		right: []
	}, o = [];
	for (let e of i) o.push(H(a, e.contours, t.siblingGap));
	let s = i.map((e, t) => K(e.root, o[t])), c = (s[0].localX + s[s.length - 1].localX) / 2, l = {
		node: e,
		localX: 0,
		width: r,
		children: s.map((e) => K(e, -c))
	}, u = W(l, t);
	if (u) return {
		root: u,
		contours: G(u, t)
	};
	let d = {
		left: [-r / 2],
		right: [r / 2]
	};
	for (let e = 0; e < a.left.length; e++) d.left[e + 1] = a.left[e] - c, d.right[e + 1] = a.right[e] - c;
	return {
		root: l,
		contours: d
	};
}
function W(e, t) {
	let r = e.node.label.length > 0 ? t.rowHeight - t.fontSize - t.labelGap : t.rowHeight;
	if (r <= 0 || e.children.length < 2) return null;
	let i = !1, a = (e, o, s) => {
		let c = n(e.node), l = s * (r + o * t.rowHeight) - e.localX;
		return c < 0 ? l * s <= 0 ? e : (i = !0, K(e, l)) : {
			...e,
			children: e.children.map((e, t) => t === c ? a(e, o + 1, s) : e)
		};
	}, o = e.children.length - 1, s = e.children.map((e, t) => (t === 0 || t === o) && n(e.node) >= 0 ? a(e, 0, e.localX / r) : e);
	return i ? {
		...e,
		children: s
	} : null;
}
function G(e, t) {
	let n = {
		left: [],
		right: []
	}, r = (e, t, r) => {
		n.left[e] = Math.min(n.left[e] ?? Infinity, t - r / 2), n.right[e] = Math.max(n.right[e] ?? -Infinity, t + r / 2);
	}, i = (e, n) => {
		if (r(n, e.localX, R(e.node, t)), e.node.isTriangle) for (let i = 1; i <= V(t); i++) r(n + i, e.localX, z(e.node, t));
		e.children.forEach((e) => i(e, n + 1));
	};
	return i(e, 0), n;
}
function K(e, t) {
	return {
		node: e.node,
		localX: e.localX + t,
		width: e.width,
		children: e.children.map((e) => K(e, t))
	};
}
function q(e, t, n, r, i, a) {
	let o = {
		node: e.node,
		x: e.localX + n,
		y: i[t],
		width: e.width,
		depth: t,
		children: e.children.map((e) => q(e, t + 1, n, r, i, a))
	};
	return a.set(e.node.path, o), o;
}
function J(e, t) {
	let n = [], r = 0;
	function i(e, a) {
		a > r && (r = a);
		let o = B(e, t);
		if (o > 0) {
			let e = o + t.labelGap + t.fontSize * .5;
			e > (n[a] ?? 0) && (n[a] = e);
		}
		for (let t of e.children) i(t, a + 1);
	}
	i(e, 0);
	let a = [0];
	for (let e = 1; e <= r; e++) a[e] = a[e - 1] + Math.max(t.rowHeight, n[e - 1] ?? 0);
	return a;
}
function Y(e, t = {}) {
	let n = {
		...P,
		...t
	}, { root: r, contours: i } = U(e, n), a = Math.min(...i.left), o = -a, s = J(e, n), c = /* @__PURE__ */ new Map(), l = q(r, 0, o, n, s, c), u = Math.max(...i.right) - a, d = 0;
	for (let e of c.values()) {
		let t = B(e.node, n), r = t > 0 ? e.y + t : e.y + n.fontSize, i = e.node.isTriangle ? r + n.labelGap + n.triangleHeight + n.fontSize * 1.3 : r + n.fontSize * .3;
		i > d && (d = i);
	}
	return {
		root: l,
		width: u,
		height: d,
		nodesByPath: c
	};
}
function X(e) {
	let t = /* @__PURE__ */ new Map(), n = 0;
	function r(e, i) {
		let a = n++;
		if (e.arrowTag) {
			let n = t.get(e.arrowTag) ?? [];
			n.push({
				node: e,
				depth: i,
				order: a
			}), t.set(e.arrowTag, n);
		}
		for (let t of e.children) r(t, i + 1);
	}
	r(e, 0);
	let i = [];
	for (let [e, n] of t) {
		if (n.length < 2) continue;
		let t = [...n].sort((e, t) => e.depth === t.depth ? t.order - e.order : t.depth - e.depth);
		for (let n = 0; n < t.length - 1; n++) {
			let r = t[n], a = t[n + 1];
			i.push({
				id: `${r.node.path}->${a.node.path}`,
				fromPath: r.node.path,
				toPath: a.node.path,
				tag: e
			});
		}
	}
	return i;
}
var Z = {
	shape: "curve",
	headTo: "arrow",
	headFrom: "none",
	lineType: "solid"
}, Q = 3 / 4;
function $(e) {
	return e / Q;
}
function ee(e, t) {
	if (e !== "solid") return e === "dashed" ? `${t * 4} ${t * 2.5}` : `0 ${t * 2.5}`;
}
function te(e, t, n) {
	let r = t.get(e);
	return {
		shape: r?.shape ?? Z.shape,
		headTo: r?.headTo ?? Z.headTo,
		headFrom: r?.headFrom ?? Z.headFrom,
		widthPx: $(r?.widthPt ?? n),
		lineType: r?.lineType ?? Z.lineType
	};
}
var ne = "0.2.0";
export { i as ParseError, r as branchLines, t as branchStyleOf, ee as dashArray, P as defaultLayoutOptions, X as detectConnectors, Y as layoutTree, A as parseDocument, j as parseTree, te as resolveLineStyle, ne as version };
