# dendrograph-core

Dendrograph の「ブラケット記法の読み取り」と「樹形図の配置計算」だけを取り出した JavaScript ファイルです。ほかの Web ツールから読み込んで使えます。依存ライブラリはありません（数式用の MathJax も含みません）。ライセンスは [MIT](../LICENSE) です。

## 読み込み方

版ごとに置き場所が決まっています。公開済みの版の中身は変わりません。更新時は新しい版番号の場所に置きます。

```js
import { parseTree, layoutTree, detectConnectors, arrowDrawings, figureBounds, ParseError } from
  'https://mugeikug.github.io/dendrograph/core/v0.10.0/dendrograph-core.js'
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
| `label` | ラベル。`{ text, script }` の配列。`script` は `normal` / `sub` / `sup` / `italic` / `bold` / `math`。下付き・上付きの一部が斜体・太字のときは、その断片に `style: 'italic'` / `'bold'` が付く（v0.4.0 から。`which_{[\it{q}]}` は「[」「q」（`style: 'italic'`）「]」の3つの `sub` になる）。v0.6.0 から、空白の命令（`\quad` など）は `text` が空で `space` の付いた断片に、`\rlap{…}` / `\llap{…}` の中の断片には `lap: 'right'` / `'left'` が付く（下の「空白とはみ出し」）。ラベルの両端の空白は除かれ、続けて打った空白は1つになる |
| `children` | 子の配列 |
| `isTriangle` / `triangleYield` | 三角形で省略する節点か／三角形の下に書く文字列（`label` と同じ形） |
| `roof` | 三角形の中に句を書いた節点（`[T'! will [VP read it] tomorrow]`。v0.4.0 から）。`isTriangle` は `false` で、三角形の下に並ぶ語と句が `children` になる。子への枝は描かず、代わりに `roofTriangle` の三角形を描く |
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
| `fontStyle` | `\fontstyle` の指定 `{ face?, cjkFace?, sizePt?, color? }`（v0.5.0 から）。書かれていない項目は無い。下の「フォント」の `applyFontStyle` で `layoutTree` のオプションにする |

`\linestyle[...]{終点}{始点}`・`\path`・`\domain`（v0.4.0 から。2つの名前の順は v0.4.1 で終点・始点に変わりました）の指定は、`tree`（根）の `links` / `paths` / `domains` に入ります。描くときは下の `detectConnectors`・`pathLines`・`domainShapes` を使えば、これらを直接読む必要はありません。

語の一部に付けた名前（`` which_{[q]}`q1 ``）は、その断片の `anchor` に入ります。断片が複数にわたるとき（`` _{[\it{q}]}`q1 ``）は、最初の断片に `anchor` と、いくつの断片にかかるかを表す `anchorSpan` が付きます。

縦横の比率は、`layoutTree` の結果の `x` と `y` に掛けます。文字の大きさ、`labelGap`、三角形の幅には掛けません。三角形の高さは、下の表のとおり行の間隔から決めます。

### `layoutTree(tree, options?)`

各節点の位置を計算します。省略した項目には `defaultLayoutOptions` の値が使われます。

`\treesize` で縦を縮める図では、その比率を `options.scaleY` に渡してください（v0.4.3 から。例: `layoutTree(tree, { measureText, scaleY: treeSize.height ?? 1 })`）。横の位置は、縦に縮めたときの高さで、語・枝・三角形・`\domain` の形が重ならないように決めるので、比率によって変わります。渡さなければ 1（縮めない）として計算します。そのあと `x` と `y` に比率を掛けるのは、これまでどおりです。

横を縮める図では、その比率も `options.scaleX` に渡してください（v0.6.1 から。例: `layoutTree(tree, { measureText, scaleY: treeSize.height ?? 1, scaleX: treeSize.width ?? 1 })`）。`x` に比率を掛けたあとで語・枝・三角形が重ならないように、狭める分を隙間だけに留めて並べます。そのため、語が詰まった木では、指定した比率ほどには狭くなりません（Dendrograph 本体で `\treesize[, 50%]` と書いた木は、元の幅の 9 割近くに留まることがあります）。渡さないと、これまでどおり位置にだけ比率が掛かり、語が重なることがあります。1 以上の比率では何も変わりません。

v0.4.3 から、横の並べ方が変わりました。

- 行ごとにではなく、高さ 1px ごとに、語やラベルの文字の範囲・枝・三角形・`\domain` の形を比べ、どの高さでも重ならないところまで寄せます。高さの違うもの（三角形の下の句の隣の語と、その句の枝の先の語など）は、上下に食い込めます。
- 右の子をたどってできる背骨（`[IP NP [I' I [VP V NP]]]` の IP・I'・VP）ごとに、枝の傾きを揃えます（左の枝が一直線に並ぶように）。いちばん緩い傾きが要る分かれ目（2割、少なくとも1つ。たいてい指定部の付く分かれ目）は、要るだけの傾きのままにします。残りは、そのうちいちばん緩い傾きが要るものに揃えて広げます。三角形と、三角形の下の句は揃えません。
- このため、ほとんどの木で節点の `x` が v0.4.2 と少し変わります。`width` には `\domain` の形も含まれます。

戻り値の `root` と `nodesByPath` の各節点は `{ node, x, y, width, depth, children }` です。`x` は節点の中央、`y` はラベルの上端です（単位は px）。Dendrograph 本体は、次の位置に描いています（`o` は使ったオプション）。

| 描くもの | y 座標 |
|---|---|
| ラベルのベースライン | `y + o.fontSize` |
| 子への枝の始点、三角形の頂点 | `y + o.fontSize + o.labelGap`（ラベルが空の節点では `y`） |
| 枝の終点 | 子の `y` |
| 三角形の底辺（幅は `width`） | `y + o.rowHeight × 縦の比率`（`y` は比率を掛けたあとの値。次の行の高さなので、下の文字列が隣の枝の先と揃う） |
| 三角形の下の文字列のベースライン | 底辺 `+ o.fontSize` |

三角形の中に句を書いた節点（`roof`）では、子の語や句が次の行に並び、ラベルのない句と三角形だけは、その行より少し下（`y` がその分大きい）から始まります。下がる量（`o.fontSize × 0.6`）はその節点の `drop` に入っています（v0.4.2 から）。v0.4.2 からは、縦の比率（`\treesize`）を小さくしてもこの量を縮めず、三角形の底辺と句の間を空けたままにします。比率を掛けるときは、`y × 縦の比率` に `dropShift(節点, 縦の比率)` を足してください（`drop` の無い節点では 0）。その節点が三角形なら、底辺の位置はその分を引いた値です。その句の横に並ぶ語は、句の枝に重ならない位置に置きます（v0.4.2 では枝の広がる範囲の外。v0.4.3 からは、枝にかからなければその内側まで寄せます）。

`measureText(text, fontSize, fontFamily?)` は文字列の幅（px）を返す関数です。省略すると文字数からの概算になるので、実際の表示では上の例のように指定してください。v0.5.0 から、3つ目の引数に CSS の font-family の値（`\fontstyle` で決まる書体。下の「フォント」）が渡されます。`ctx.font = `${fontSize}px ${fontFamily ?? DEFAULT_FONT_FAMILY}`` のように使ってください。無視しても動きますが、`\fontstyle` のある図では幅が合わなくなります。

v0.9.2 から、`options.lineStyles` に `parseDocument` の `lineStyles` を渡せます（例: `layoutTree(tree, { measureText, lineStyles })`）。渡すと、「コ」の字型の線（`square`・`rounded`）の両端から下りる縦の部分を、枝と同じように語や枝から離して配置します。たとえば `[I [vP John [v' wondered-v …]]]` の I と John を結ぶ線では、John から下りる線が wondered-v に掛からない所まで、vP の枝が広がります。渡さなければ、これまでどおりの配置です。

v0.5.0 から、ラベルの左右に取る余白が `fontSize × 0.75` になりました（以前は 12px 固定。既定の 16px では同じ値です）。

### `branchLines(root, defaultWidthPt)`

描くべき枝を `{ from, to, widthPt, lineType }` の配列で返します。`from` と `to` は `layoutTree` の節点で、`lineType` は `solid` / `dashed` / `dotted` です。`none` の枝は含まれません。`none` で枝を伸ばしたところは1本の線にまとまっているので、`children` をたどらずに、この配列のとおりに線を引いてください。

三角形の線の見た目は `branchStyleOf(node, 0, defaultWidthPt)` で分かります（`node` は `TreeNode`。`lineType` が `none` なら描かない）。`roof` の節点の子への枝は、この配列に含まれません。

`stroke-dasharray` の値は `dashArray(lineType, 太さpx, 長さpx?, 閉じた線か?)` で得られます（1pt = 4/3px。`dotted` では `stroke-linecap: round` も必要）。線の長さを渡すと、本体と同じく、目を少し伸び縮みさせて両端が線（点）になり、短い線でも3本（点なら4つ）以上見えるようにします（v0.4.1 から）。三角形の辺や `\domain` の枠のような閉じた線では、4つ目の引数を `true` にすると、一周でちょうど割り切れるようにします。長さは、描いた `<path>` の `getTotalLength()` で測れます。

```js
const { tree, treeSize, branchWidthPt = 1 } = parseDocument(source)
const { root } = layoutTree(tree, { measureText })
for (const { from, to, widthPt, lineType } of branchLines(root, branchWidthPt)) {
  // from から to へ線を引く
}
```

v0.8.0 から `lineType` に `double`（二重線）が加わりました。描き方は下の「二重線」を見てください。

### 2つの節点が同じ要素を支配するとき（`=名前`。v0.8.0 から）

`[S John [VP_1 wrote =x] and [VP_2 played [NP~x a scherzo]]]` のように、子の位置に `=名前` と書くと、その親は `~名前` の付いた節点（ここでは NP）も子に持ちます。`=` を語として書くときは `\=` です（単独の `=` はそのまま語になります）。

- 読み取ると、`=名前` の位置には葉の節点ができ、`shared: { name, path, label }` が付きます（`path` と `label` は `~名前` の節点のもの）。配置ではこの葉が場所だけを取り、ラベルは描きません（`TreeNode` を自分で描くときは `shared` のある節点を飛ばしてください）。
- `branchLines` はこの葉への枝を返しません。代わりに `sharedBranchLines(layout, options?, scaleX?, scaleY?)` が、親から `~名前` の節点への線を `{ from, slot, to, widthPt, lineType, around, d, doubleD? }` の配列で返します。`d` は SVG のパスデータ、`doubleD` は二重線のときの2本の線です（描き方は `doublePieces` と同じ）。`around` が `true` のときは、相手が親自身の子の下にあるので曲線になります。普通の枝と同じ太さ・線種で、枝と一緒に描いてください。
- 相手が親より上にあるとき（v0.9.1 から）、`d` は曲線になります。親から下がって、親の子の語の下で向きを変え、木の外側を上って、相手に上から入る線です。途中の語には掛かりません。`around` は `false` のままです。
- `=名前` の場所と相手が同じ高さで隣り合い、間に何もないときは、`layoutTree` は2つを同じ所に重ねて置きます（v0.10.0 から）。`[α β γ~1][δ =1 ε]` では、δ の下の `=1` が γ と同じ `x` になり、α と δ からの枝が γ を挟んで左右対称になります。1つの木の中でも、別々の木の間でも同じです。そうして置いた親の枝は、木の傾きに合わせて広げません。
- `~名前` がない、または相手が親自身かその上の節点のときは、読み取りでエラーになります。
- `\path` は `=名前` を通り抜けないので、2つの節点の間の経路は、書いた位置の枝をたどる1通りに決まります。`=x~w` のように名前を付けると、その名前を `\path` の下の端にできます（v0.9.0 から）。`pathLines` の線は、親からの枝に沿って x の所まで来て止まります。この名前は `\path` の下の端にしか使えず、`\linestyle`・`\domain`・移動の矢印に使うと、読み取りでエラーになります。

```js
for (const { d, widthPt } of sharedBranchLines(layout, { measureText })) {
  // <path d={d} fill="none" stroke-width={widthPt * 4 / 3} />
}
```

### `detectConnectors(tree)`

同じ `~tag` の付いた節点を結ぶ移動の矢印を、`{ id, fromPath, toPath, tag }` の配列で返します。`fromPath` が痕跡（矢印の始点）、`toPath` が移動先です。`\linestyle[...]{終点}{始点}` で引く線も含みます（v0.4.0 から）。語の一部が端のときは `fromAnchor` / `toAnchor` にその名前が入ります。

### `arrowDrawings(layout, connectors, options?, lineStyles?, scaleX?, scaleY?)`

移動の矢印を、Dendrograph 本体が手で調整していないときに描くのと同じ形で返します（v0.3.0 から）。各要素は次のとおりです。

| 項目 | 意味 |
|---|---|
| `connector` | `detectConnectors` の要素 |
| `from` / `to` | 始点・終点 `{ x, y }`（px。`layoutTree` の座標に縦横の比率を掛けたもの） |
| `d` | 線の SVG パスデータ（`<path d="…">` にそのまま使える） |
| `pieces` | 実際に描く線（v0.4.0 から）。ふつうは `[d]`。ラベルを線の上に置く（`labelpos=on`）ときは、ラベルの両側の2本 |
| `style` | 線の見た目 `{ shape, headTo, headFrom, widthPx, lineType, color, label?, sizeTo, sizeFrom }`。`sizeTo` / `sizeFrom` はその端の矢印の頭の大きさ（px。v0.10.0 から。下の「線の端の印」）。`\linestyle` があればそれ、無ければ既定値。`color` は `"ff0000"` のような16進6桁 |
| `label` | ラベルを置く位置（v0.4.0 から。下の「線のラベル」） |
| `doublePieces` | 二重線（`style.lineType` が `double`）のときだけ（v0.8.0 から）。`pieces` の各線の代わりに描く2本の線のパスデータ。下の「二重線」 |

- `options` は `layoutTree` に渡したものと同じものを渡してください（`measureText` や `fontSize` で終点の位置が変わります）。`\linestyle` を使うときは、`parseDocument` の `lineStyles` と、枝の太さを `options.branchWidthPt` に渡します。
- `scaleX` / `scaleY` は縦横の比率（`\treesize`）です。
- 終点は移動した句の真ん中の下です。その線が語にかかるときは、左右のうち近い方の語と語のすきまに移ります（v0.4.1 から。それまでは常に左）。ほかの矢印や `\path` の線が端の印にかかるときは、その端を語の方へ（最大1行分）上げ、線が印ではなく軸と交わるようにします（v0.4.1 から）。それでも別の矢印の折れ線（`shape=square`）が矢印の頭の近く（頭の長さ以内）で軸と交わるときは、その折れ線の横の部分を頭から遠ざけます（v0.4.2 から）。曲線は枝や語を避けるように選ばれ、痕跡からはまっすぐ出て、移動先に近づくほど強く曲がります。
- 線の端の印は SVG の `marker` で描きます。`headTo` の印は最後の線の `marker-end`、`headFrom` の印は最初の線の `marker-start` に付けます（`none` なら付けない）。Dendrograph 本体では、印の種類と色ごとに次のものを使っています（`fill` は線の色）。

**線の端の印**（v0.10.0 で大きさと楔形の形が変わりました）: 矢印の頭の大きさ（一辺 px）は、`style.sizeTo` / `style.sizeFrom`（`\path` では `pathLines` の `sizeTo` / `sizeFrom`）に入っています。既定は「文字の大きさ（px）× 0.4 + 線の太さ（px）× 2」で、文字の大きさに比例します（16px・太さ 1pt では 9.07px。v0.9.2 までは「太さ × 2 + 8/3」で、文字の大きさによらず 5.33px でした）。`\linestyle` / `\path` の `tosize=150%`・`fromsize=60%` は、この既定に掛ける割合で、`LineStyleSpec` / `PathSpec` の `sizeTo` / `sizeFrom` に 1.5・0.6 のように入ります。`arrowheadSize(widthPx, fontSize, 割合?)` でも求められます。

印は `arrow` / `wedge`（楔形）/ `none` / `circle` / `square` / `diamond`（菱形）の6種類です（v0.8.0 から）。wedge は v0.10.0 から、arrow の 0.9 倍の幅で、後ろが長さの 0.45 まで抉れた形です（v0.9.2 までは arrow と同じ幅で 0.3）。circle・square・diamond は線の端を中心に置く小さめの印で、線の向きに沿う長さは `smallMarkerHalf(kind, 頭の大きさ) * 2` px です（矢印の頭の 0.7・0.62・0.9 倍）。**v0.10.0 から、`smallMarkerHalf` の2つ目の引数は線の太さではなく、その端の矢印の頭の大きさ（`style.sizeTo` など）です。**

```html
<!-- arrow（wedge は path の d を "M 0 0.5 L 10 5 L 0 9.5 L 4.5 5 z" に）。
     markerWidth/Height は style.sizeTo（16px・1pt なら 9.07） -->
<marker id="m-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse"
        markerWidth="9.07" markerHeight="9.07" orient="auto-start-reverse">
  <path d="M 0 0 L 10 5 L 0 10 z" fill="#000000" />
</marker>
<!-- circle（markerWidth/Height は smallMarkerHalf('circle', 9.07) * 2 = 6.35。
     square は <rect x="0" y="0" width="10" height="10" />、diamond は <path d="M 10 5 L 5 0 L 0 5 L 5 10 z" />） -->
<marker id="m-circle" viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse"
        markerWidth="6.35" markerHeight="6.35" orient="auto-start-reverse">
  <circle cx="5" cy="5" r="5" fill="#000000" />
</marker>
```

- 印の大きさは端ごとに違うことがあるので、`marker` は種類・色・大きさの組ごとに用意してください。
- 太い線では、線が矢印の頭の先の横からはみ出すことがあります。Dendrograph 本体は、線を arrow の頭なら頭の大きさの半分、wedge なら 0.25（v0.9.2 までは 0.4）だけ手前で止め、印は元の線に付けています（`stroke="none"` の写しの線）。Word への書き出しでは v0.10.0 から、矢印の頭も塗りつぶした図形で描いています（Word の線の端の矢印は、線の太さに応じた3段階の大きさと決まった形しか選べないため）。

**二重線**（v0.8.0 から。`type=double`）: 2本の線と、その間のすきまが、それぞれ線の太さになります（全体で太さの3倍）。

- 矢印と `\path`: `doublePieces` の各パスデータを、線の太さ・線の色で `fill="none"` にして描きます（2本の線は、arrow の頭の下、wedge の抉れの所で止まっています）。印は `pieces` の方に付け、その線は `stroke="none"` にします。
- 枝・三角形・`\domain` の枠線: `doubleLinePath(points, widthPx, closed)` が2本の線のパスデータを返します。枝は `[上端, 下端]`、三角形は3つの角を `closed = true` で渡します。`\domain` の `rect`・`ellipse` は、`rectOutline(box, radius)`・`ellipseOutline(box)` で角の点にしてから渡します。塗りは元の図形で、枠線なしで描きます。
- `dashArray` は二重線には何も返しません。

```js
const { tree, lineStyles, branchWidthPt = 1 } = parseDocument(source)
const options = { measureText, branchWidthPt }
const layout = layoutTree(tree, options)
for (const { d, style } of arrowDrawings(layout, detectConnectors(tree), options, lineStyles)) {
  // <path d={d} fill="none" stroke="black" stroke-width={style.widthPx} …>
}
```

### `figureBounds(layout, connectors, options?, lineStyles?, scaleX?, scaleY?)`

木と矢印（v0.4.0 からは `\path`・`\domain`・ラベルも）の全体が収まる範囲 `{ minX, minY, maxX, maxY }`（px）を返します（v0.3.0 から）。矢印は木の外へ回り込むことがあり、`minX` や `minY` が負になることもあります。SVG の大きさは `layoutTree` の `width` / `height` ではなく、この範囲から決めてください（例: `viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}"`）。引数は `arrowDrawings` と同じです。

### `pathLines(layout, options?, scaleX?, scaleY?)`

`\path` の線を、Dendrograph 本体と同じ形で返します（v0.4.0 から）。各要素は `{ spec, pieces, widthPx, sizeFrom, sizeTo, label?, doublePieces? }` です（`sizeFrom` / `sizeTo` は両端の矢印の頭の大きさ。v0.10.0 から）（`doublePieces` は二重線のときだけ。`arrowDrawings` と同じ）。

- `pieces`: SVG パスデータの配列。ラベルのある節点や `labelpos=on` のラベルで線が切れるので、複数になります。波線（`wavy`）もこの中で波になっています。
- `spec`: `{ fromPath, toPath, headFrom, headTo, lineType, color, … }`。`headTo` の既定は v0.4.1 から `arrow`（`\linestyle` と同じく、終点に矢印・始点は無し）。`stroke` は `#${spec.color}`、破線は `dashArray(spec.lineType, widthPx, 長さ)` です（長さは各 `pieces` の線ごと）。印は `arrowDrawings` と同じく、最初の線の `marker-start` と最後の線の `marker-end` に付けます。
- 枝より後、ラベルより先に描くと、本体と同じ重なり方になります。

### `domainShapes(layout, options?, scaleX?, scaleY?)`

`\domain` の図形を返します（v0.4.0 から）。木より先（後ろ）に描きます。

- `kind: 'rect'` / `'ellipse'`: `box` `{ x, y, w, h }` に収まる四角・楕円
- `kind: 'polygon'`: `points` を結ぶ多角形（`hull`。v0.4.1 から、節点を頂点に下の語までを囲む家形の五角形）
- `spec.fill`: 塗りの色（16進6桁。無ければ塗らない）。`spec.line`: 枠線 `{ widthPt, lineType, color }`（無ければ描かない）

### `roofTriangle(node, options?, scaleX?, scaleY?)`

`roof` の節点（`layoutTree` の節点）の三角形の頂点 `{ apex, left, right }` を返します（v0.4.0 から）。線の見た目は三角形と同じく `branchStyleOf(node.node, 0, defaultWidthPt)` です。

### 線のラベル

`arrowDrawings` と `pathLines` の `label` は `{ segments, center, box, baselineY }` です。`segments` を `label` と同じように、`x = center.x`、ベースライン `baselineY` で中央揃えにして描きます。`box` は文字の占める範囲です。

### 下付き・上付き文字を SVG で描くとき

`<tspan>` には `y` ではなく `dy`（直前からのずれ）を指定してください。`text-anchor="middle"` の中で `y` を指定すると、ブラウザが文字片ごとに中央揃えをし直し、位置が崩れます。断片に `style` があれば、`font-style="italic"` / `font-weight="bold"` を付けます。

### フォント（`\fontstyle`。v0.5.0 から）

`\fontstyle[フォント, 大きさ, 色]` は、すべてのラベルの書体・大きさ・色の指定です（記法は記法ガイドの「フォント・文字の大きさと色」）。`parseDocument` の `fontStyle` を `applyFontStyle(options, fontStyle)` に渡すと、`layoutTree` に渡すオプションになります。

```js
const { tree, fontStyle } = parseDocument(input)
const options = applyFontStyle({ ...defaultLayoutOptions, measureText }, fontStyle)
const layout = layoutTree(tree, options)
// ラベルは options.fontSize（px）の options.font.css で、色 options.font.color（無ければ黒）で描く
```

- 大きさが 12pt 以外のときは、`fontSize` と一緒に `rowHeight`・`siblingGap`・`minNodeWidth`・`labelGap`・`triangleHeight` も同じ比率で変えます（木の形を保つため）。線の太さ（pt）は変えません。1pt = 4/3px です。
- `options.font` は `labelFont(fontStyle)` の結果 `{ css, latin, eastAsia, color?, bundled? }` です。`css` は SVG の `font-family` に、`latin` / `eastAsia` は Word などに渡すフォント名に使えます。`color` は 6桁の16進数で、黒のときは付きません。数式にも同じ色を付けます（線には付けません）。
- `\fontstyle` がなくても `font` は既定（Times New Roman と游明朝）の値で入ります。`DEFAULT_FONT_FAMILY` は同じ既定の CSS の値です。
- アプリに同梱しているフォントは `BUNDLED_FONTS`（`{ family, dir, faces: [{ file, style, weight }], generic }` の配列）にあり、`bundledFont(名前)` で引けます。ファイルは `https://mugeikug.github.io/dendrograph/fonts/<dir>/<file>` に、ライセンス文書と一緒に置いてあります。インストールなしで使うには、`FontFace` で読み込み、読み込みが終わってから `layoutTree` で測り直してください（終わる前に測ると、代わりの書体の幅になります）。`options.font.bundled` があれば、同梱フォントの指定です。

### 空白とはみ出し（`\quad`・`\rlap`。v0.6.0 から）

ラベルの中の TeX の空白の命令と `\rlap{…}` / `\llap{…}` は、断片として読み取られます（記法は記法ガイドの「空白とはみ出し」）。

- 空白: `{ text: '', script: 'normal', space }`。`space` は `{ em?, pt?, word?, tex }` で、幅は `spaceWidth(space, options)`（px）で分かります（`em` は文字の大きさに対する比、`pt` は pt、`word` はそのフォントの空白1つ。`\!` は負）。`tex` は書かれた命令です。空白の断片には何も描きません。
- はみ出し: `\rlap{…}` の中の断片には `lap: 'right'`、`\llap{…}` の中には `lap: 'left'` が付きます。その断片は幅を取らず、書いた位置から右へ（`left` は左へ）はみ出します。`NP\rlap{-ga}` では「NP」が節点の `x` の中央に来て、枝はその真下から出ます。
- `layoutTree` は、はみ出した部分も隣と重ならないように並べます。その節点の `width` は、広い側の2倍です（左右は同じではありません。範囲は `labelSides`）。

`hasPlacedParts(label)` が `true` のラベル（空白かはみ出しがある）は、`<tspan>` を続けて並べる描き方ではなく、断片ごとに位置を決めて描いてください。位置は `placeSegments(label, options, drawn)` で得られます。

```js
const { lefts, widths, left, right } = placeSegments(label, options, !label.some((s) => s.script === 'math'))
label.forEach((seg, i) => {
  if (seg.space) return
  // seg を x = 節点の x + lefts[i] に、text-anchor="start" で描く
  // （下付き・上付きは、ベースラインをずらし、0.68 倍の大きさで）
})
```

- `drawn` は、下付き・上付きを描く大きさ（0.68 倍）で測るかどうかです。数式のないラベルでは `true`、数式のあるラベルでは `false` にすると、Dendrograph 本体と同じ位置になります。
- `left` / `right` は、ラベルが節点の `x` から左右にどれだけ広がるかです（px）。`labelSides(label, options)` も同じ値を返します（こちらは常に、下付き・上付きを全体の大きさで測った値）。
- Forest の書き出しなどで命令を書き戻すときは、空白は `space.tex`、はみ出しは同じ `lap` が続く断片を `\rlap{…}` / `\llap{…}` で囲みます。

### 文（`parseSentence`。v0.7.0 から）

`parseSentence(input)` は、樹形図ではなく1行の文を読み取ります（記法は記法ガイドの「文に線を引く」）。文の中では `[ ]` と `~` はただの文字で、`` `名前 ``・`_{...}`・`^{...}`・`\it{...}`・`$...$` などは木のラベルと同じです。文の後ろには `\linestyle` と `\fontstyle`、v0.10.0 からは `\gap` と `\replacebraces` が書けます（ほかの命令や、文の無い入力は `ParseError`）。

- 戻り値は `parseDocument` と同じ形です。`tree` は子の無い根1つで、`sentence: true` が付き、文全体がその `label` に入ります。`treeSize` は `{}` です。
- `layoutTree` と `detectConnectors`・`arrowDrawings`・`figureBounds` は、木と同じように使えます。根の `x` が文の中央、`y + o.fontSize` がベースラインです。文は木のラベルと同じように描いてください。
- 同じ名前の2か所は、後ろ（右）の方から前（左）の方へ結ばれます（`from` が後ろ）。
- `arrowDrawings` の線は、文の下（`style.side === 'above'` なら上）を通ります。`d` をそのまま描けば、本体と同じ形になります。
  - `curve`: 両端の語の中央を通る弧を、語のすぐ下（上）の所で切ったもの。近い語の間では 90° の円弧です。深さは約 1.25 行（1行は文字の大きさの 1.2 倍）までで、それより遠い語の間では、楕円の弧になります。長いほど語のすぐ下を急な角度で横切るようになり（初めはゆっくり、次第に速く）、上限は 75° です。
  - `square` / `rounded`: 語から下り、横に渡る折れ線。
  - 隣り合う語のように近すぎて、語の中央を通る 90° の弧ではほとんど見えないときは、語のすぐ下の所を両端とする 90° の弧になります（90° を超えません）。
  - 線が重なるときは、長い線ほど外側を通ります。
  - 線のラベルは、`labelpos=` が無ければ、線の語から遠い側（下を通る線なら `below`）になります（`parseSentence` の `lineStyles` にその値で入ります）。語の側や線の上（`on`）に置くときは、ラベルが語に掛からない深さまで線を離します。

1つの節点（文も含む）の中に同じ名前が2か所あるときは、`detectConnectors` の要素に、それぞれ何番目か（0 から）を表す `fromOccurrence` / `toOccurrence` が付きます（0 のときは付きません）。v0.6.1 までは、どちらも最初の1か所を指していました。

v0.7.0 では、次のものも加わりました。

- `\linestyle` の `shape=rounded`（`square` の角を丸めたもの）と、7番目の項目 `side=above|below`（`style.side`。既定 `below`。文でだけ使います）。`rounded` の線も `d` に入っています。
- `\domain` の `shape=rounded`（角の丸い四角）。`domainShapes` では `kind: 'rect'` に `radius`（px）が付くので、`<rect rx={radius} ry={radius}>` で描いてください。
- `\` を前に付けた記号は、ただの文字になります。これまでの `\[ \] \{ \} \~ \$ \`` に加え、`\_ \^ \@ \# \% \& \\` も使えます。2つ以上続く下線（`__`）は、そのまま文字（空所の下線）です。木の中でも同じです。

### 複数の木・複数行の文（`\newline`。v0.9.0 から）

`[ ]` の木を続けて書くと横に並び、`\newline` の後の木は次の段に並びます。文では、`\newline` の所で改行します。

- 木が2つ以上（文が2行以上）のときは、`tree` が描かない根になります。この根は `path: '0'` で、ラベルはありません。`children` が1つ1つの木（行）です。`rows` には、各木（行）が何段目か（0 から）が入ります。木（行）の `path` は `'0-0'`・`'0-1'`… で、その下の節点も `'0-0-1'` のように続きます。文の根と各行には、どちらも `sentence: true` が付きます。木が1つ（文が1行）のときは、今までと同じです（`rows` はなく、根の `path` は `'0'`）。
- `layoutTree` は木（行）ごとに配置し、段の中で上端を揃えて横に並べます。木では段を中央に揃え、文では行を左に揃えます。根の `LayoutNode` は最初の木の根と同じ位置にあり、描きません（ラベルも枝もありません）。`branchLines` は根からの枝を返しません。`TreeNode` を自分でたどって描くときは、`rows` のある節点を飛ばしてください。
- `detectConnectors`・`arrowDrawings`・`figureBounds` などは、そのまま使えます。名前はすべての木を通して数えるので、別々の木の節点も結ばれます（sideward movement など）。`\path` は別々の木の間には引けません（`ParseError`）。
- 文で、別々の行を同じ名前や `\linestyle{名前}{名前}` で結ぼうとすると `ParseError` になります。
- `\gap[縦, 横]`（v0.10.0 から）は、段と段の間（文では行と行の間）と、同じ段の木と木の間を、既定（文字の大きさの 2 倍（文では 2.5 倍）と 3 倍）に掛ける割合で決めます。0% も書けます。読み取ると、根の `gap: { rows?, trees? }` に 0.5 のような値で入り、`layoutTree` がそれに従って並べます。

### 括弧の入れ替え（`\replacebraces`。v0.10.0 から）

木や文の後ろに `\replacebraces` と書くと、その木や文の中では `{` `}` がただの文字になり、`_{...}` などの括弧の代わりに `|` を使います（記法は記法ガイドの「記号自体を書きたいとき」）。`parseDocument`・`parseTree`・`parseSentence` は、読み取りの初めにこの入れ替えをするので、戻り値はこれまでと同じ形です（`_|[F]|` は `_{[F]}` と同じ断片になります）。

- `|` は、`_`・`^`・`` ` ``・`\it`・`\bf`・`\hspace`・`\rlap`・`\llap` の直後と、括弧の外では開き、それ以外では閉じます。閉じていない `|` は `ParseError`（`position` は開いた `|` の位置）です。
- 文字の位置は入れ替えの前後で変わらないので、`ParseError` の `position` は書いた文字列の位置のままです。
- 後ろの指定（`\linestyle{名前}` など）と `$...$` の中は、入れ替えません。
- `\textbar` は `|` という文字です（`\replacebraces` が無くても使えます）。Forest の書き出しでは、`|` を `\textbar{}` と書きます。

### 数式（`$...$`）

数式の組版は含みません。`$...$` は `script: 'math'` の断片として読み取られ、幅は TeX のソースをそのまま書いたものとして計算されます。数式に対応する場合は、`layoutTree` のオプション `measureMath(source, display, fontSize)` に `{ widthPx, heightPx }` を返す関数を渡してください。

## 不具合の報告

[Issues](https://github.com/mugeikug/dendrograph/issues) へお願いします。

## 新しい版の公開手順（開発者向け）

1. [src/lib.ts](../src/lib.ts) の `version` を上げ、この文書の URL も直してコミットする
2. `npm run publish:core`（公開済みの版番号なら中止される）
3. `gh release create v<版> dist-core/dendrograph-core.js --latest=false`
   （`--latest=false` を付けないと、導入ガイドの「最新版」リンクがデスクトップ版を指さなくなる）
