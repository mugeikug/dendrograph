# dendrograph-core

Dendrograph の「ブラケット記法の読み取り」と「樹形図の配置計算」だけを取り出した JavaScript ファイルです。ほかの Web ツールから読み込んで使えます。依存ライブラリはありません（数式用の MathJax も含みません）。ライセンスは [MIT](../LICENSE) です。

## 読み込み方

版ごとに置き場所が決まっています。公開済みの版の中身は変わりません。更新時は新しい版番号の場所に置きます。

```js
import { parseTree, layoutTree, detectConnectors, arrowDrawings, figureBounds, ParseError } from
  'https://mugeikug.github.io/dendrograph/core/v0.3.0/dendrograph-core.js'
```

ES モジュール形式です。`<script type="module">` の中で使うか、通常のスクリプトからは `await import('https://…')` で読み込みます。

## 使い方

```js
const ctx = document.createElement('canvas').getContext('2d')
const measureText = (text, fontSize) => {
  ctx.font = `${fontSize}px "Times New Roman", serif` // 描画に使うフォントと揃える
  return ctx.measureText(text).width
}

try {
  const tree = parseTree('[S [NP! the boy] [VP danced_{V} yesterday]]')
  const { root, width, height, nodesByPath } = layoutTree(tree, { fontSize: 16, measureText })
  const connectors = detectConnectors(tree)
  // root をたどって SVG を描く
} catch (e) {
  if (!(e instanceof ParseError)) throw e
  console.warn(`${e.position + 1}文字目: ${e.message}`)
}
```

### `parseTree(input)`

ブラケット記法を読み、木（`TreeNode`）を返します。記法に誤りがあると `ParseError` を投げます（戻り値ではありません）。

- `message`: 日本語の説明
- `messageEn`: 同じ内容の英語の説明
- `position`: 誤りの位置。**0 から数えた**、入力文字列内の添字（JavaScript の文字列の添字と同じ数え方）

`TreeNode` の内容:

| 項目 | 意味 |
|---|---|
| `path` | 木の中での位置を表す ID（`0`、`0-1` など） |
| `label` | ラベル。`{ text, script }` の配列。`script` は `normal` / `sub` / `sup` / `italic` / `bold` / `math` |
| `children` | 子の配列 |
| `isTriangle` / `triangleYield` | 三角形で省略する節点か／三角形の下に書く文字列（`label` と同じ形） |
| `arrowTag` | 移動の印（`~tag`）の名前 |
| `branchTag` / `branchStyles` | `]@名前` の名前／`\branchstyle` の指定（下の `branchLines` と `branchStyleOf` で読む） |

### `parseDocument(input)`

木に加えて、木の後ろに書かれた図全体の指定も返します。誤りがあるときは `parseTree` と同じです。

| 項目 | 意味 |
|---|---|
| `tree` | `parseTree` の戻り値と同じ |
| `treeSize` | `\treesize` の指定 `{ height?, width? }`。100% が `1`。書かれていない項目は無い |
| `branchWidthPt` | 全部の枝に共通の太さの指定（pt）。無ければ `undefined` |
| `lineStyles` | `\linestyle` の指定（`Map`）。`resolveLineStyle(tag, lineStyles, 枝の太さpt)` で読む |

縦横の比率は、`layoutTree` の結果の `x` と `y` に掛けます。文字の大きさ、`labelGap`、三角形の幅には掛けません。三角形の高さは、下の表のとおり行の間隔から決めます。

### `layoutTree(tree, options?)`

各節点の位置を計算します。省略した項目には `defaultLayoutOptions` の値が使われます。

戻り値の `root` と `nodesByPath` の各節点は `{ node, x, y, width, depth, children }` です。`x` は節点の中央、`y` はラベルの上端です（単位は px）。Dendrograph 本体は、次の位置に描いています（`o` は使ったオプション）。

| 描くもの | y 座標 |
|---|---|
| ラベルのベースライン | `y + o.fontSize` |
| 子への枝の始点、三角形の頂点 | `y + o.fontSize + o.labelGap`（ラベルが空の節点では `y`） |
| 枝の終点 | 子の `y` |
| 三角形の底辺（幅は `width`） | `y + o.rowHeight × 縦の比率`（`y` は比率を掛けたあとの値。次の行の高さなので、下の文字列が隣の枝の先と揃う） |
| 三角形の下の文字列のベースライン | 底辺 `+ o.fontSize` |

`measureText(text, fontSize)` は文字列の幅（px）を返す関数です。省略すると文字数からの概算になるので、実際の表示では上の例のように指定してください。

### `branchLines(root, defaultWidthPt)`

描くべき枝を `{ from, to, widthPt, lineType }` の配列で返します。`from` と `to` は `layoutTree` の節点で、`lineType` は `solid` / `dashed` / `dotted` です。`none` の枝は含まれません。`none` で枝を伸ばしたところは1本の線にまとまっているので、`children` をたどらずに、この配列のとおりに線を引いてください。

三角形の線の見た目は `branchStyleOf(node, 0, defaultWidthPt)` で分かります（`node` は `TreeNode`。`lineType` が `none` なら描かない）。

`stroke-dasharray` の値は `dashArray(lineType, 太さpx)` で得られます（1pt = 4/3px。`dotted` では `stroke-linecap: round` も必要）。

```js
const { tree, treeSize, branchWidthPt = 1 } = parseDocument(source)
const { root } = layoutTree(tree, { measureText })
for (const { from, to, widthPt, lineType } of branchLines(root, branchWidthPt)) {
  // from から to へ線を引く
}
```

### `detectConnectors(tree)`

同じ `~tag` の付いた節点を結ぶ移動の矢印を、`{ id, fromPath, toPath, tag }` の配列で返します。`fromPath` が痕跡（矢印の始点）、`toPath` が移動先です。

### `arrowDrawings(layout, connectors, options?, lineStyles?, scaleX?, scaleY?)`

移動の矢印を、Dendrograph 本体が手で調整していないときに描くのと同じ形で返します（v0.3.0 から）。各要素は次のとおりです。

| 項目 | 意味 |
|---|---|
| `connector` | `detectConnectors` の要素 |
| `from` / `to` | 始点・終点 `{ x, y }`（px。`layoutTree` の座標に縦横の比率を掛けたもの） |
| `d` | 線の SVG パスデータ（`<path d="…">` にそのまま使える） |
| `style` | 線の見た目 `{ shape, headTo, headFrom, widthPx, lineType }`。`\linestyle` があればそれ、無ければ既定値 |

- `options` は `layoutTree` に渡したものと同じものを渡してください（`measureText` や `fontSize` で終点の位置が変わります）。`\linestyle` を使うときは、`parseDocument` の `lineStyles` と、枝の太さを `options.branchWidthPt` に渡します。
- `scaleX` / `scaleY` は縦横の比率（`\treesize`）です。
- 終点は移動した句の真ん中の下です。その線が語にかかるときは左の語と語のすきまに移ります。曲線は枝や語を避けるように選ばれ、痕跡からはまっすぐ出て、移動先に近づくほど強く曲がります。
- 矢印の先は SVG の `marker` で描きます。`headTo === 'arrow'` なら `marker-end`、`headFrom === 'arrow'` なら `marker-start` に付けます。Dendrograph 本体では次のものを使っています。

```html
<marker id="arrowhead" viewBox="0 0 10 10" refX="8" refY="5"
        markerWidth="7" markerHeight="7" orient="auto-start-reverse">
  <path d="M 0 0 L 10 5 L 0 10 z" fill="black" />
</marker>
```

```js
const { tree, lineStyles, branchWidthPt = 1 } = parseDocument(source)
const options = { measureText, branchWidthPt }
const layout = layoutTree(tree, options)
for (const { d, style } of arrowDrawings(layout, detectConnectors(tree), options, lineStyles)) {
  // <path d={d} fill="none" stroke="black" stroke-width={style.widthPx} …>
}
```

### `figureBounds(layout, connectors, options?, lineStyles?, scaleX?, scaleY?)`

木と矢印の全体が収まる範囲 `{ minX, minY, maxX, maxY }`（px）を返します（v0.3.0 から）。矢印は木の外へ回り込むことがあり、`minX` や `minY` が負になることもあります。SVG の大きさは `layoutTree` の `width` / `height` ではなく、この範囲から決めてください（例: `viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}"`）。引数は `arrowDrawings` と同じです。

### 下付き・上付き文字を SVG で描くとき

`<tspan>` には `y` ではなく `dy`（直前からのずれ）を指定してください。`text-anchor="middle"` の中で `y` を指定すると、ブラウザが文字片ごとに中央揃えをし直し、位置が崩れます。

### 数式（`$...$`）

数式の組版は含みません。`$...$` は `script: 'math'` の断片として読み取られ、幅は TeX のソースをそのまま書いたものとして計算されます。数式に対応する場合は、`layoutTree` のオプション `measureMath(source, display, fontSize)` に `{ widthPx, heightPx }` を返す関数を渡してください。

## 不具合の報告

[Issues](https://github.com/mugeikug/dendrograph/issues) へお願いします。

## 新しい版の公開手順（開発者向け）

1. [src/lib.ts](../src/lib.ts) の `version` を上げ、この文書の URL も直してコミットする
2. `npm run publish:core`（公開済みの版番号なら中止される）
3. `gh release create v<版> dist-core/dendrograph-core.js --latest=false`
   （`--latest=false` を付けないと、導入ガイドの「最新版」リンクがデスクトップ版を指さなくなる）
