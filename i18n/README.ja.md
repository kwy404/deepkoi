<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
    <img src="../assets/banner-light.svg" alt="deepkoi: two koi circling each other. Deep equality for everything structuredClone can copy." width="840">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/kwy404/deepkoi/actions/workflows/ci.yml"><img src="https://github.com/kwy404/deepkoi/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/deepkoi"><img src="https://img.shields.io/npm/v/deepkoi.svg" alt="npm version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-2fb39b.svg" alt="zero dependencies">
  <a href="https://bundlephobia.com/package/deepkoi"><img src="https://img.shields.io/bundlephobia/minzip/deepkoi.svg" alt="bundle size"></a>
  <img src="https://img.shields.io/badge/coverage-100%25-2fb39b.svg" alt="100% line coverage">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
</p>

<p align="center">
  <a href="../README.md">English</a> | <a href="README.pt.md">Português</a> | <a href="README.es.md">Español</a> | 日本語
</p>

**deepkoi** は、JavaScript と TypeScript のためのオブジェクト深い比較(deep equal)ライブラリです。オブジェクト、配列、`Map`、`Set`、typed array、`ArrayBuffer`、`DataView`、`Date`、`RegExp`、エラー、循環参照、共有参照を、`structuredClone` と同じルールで比較します。依存ゼロで、Node、Bun、Deno、ブラウザで動作し、`diff` 関数で 2 つの値が食い違う正確なパスを取得できます。

ルールは単純です。`structuredClone` が保持する要素は deepkoi も比較し、コピーが捨てる要素は `equal` でも無視します。そのため `equal(x, structuredClone(x))` は、クローンが受け付けるすべての値で `true` になります。`strictEqual` は、コピーでは区別できない要素も加えて比較します。プロトタイプ、ゼロの符号、配列の穴、参照の共有のされ方などです。

ウェブサイトとプレイグラウンド: https://kwy404.github.io/deepkoi/

## インストール

```sh
npm i deepkoi
```

```sh
bun add deepkoi
deno add npm:deepkoi
```

## クイックスタート

```js
import { equal, strictEqual, diff } from 'deepkoi';

const a = { tags: new Set(['koi']), at: new Date(0), bytes: new Uint8Array([1, 2]) };
const b = structuredClone(a);

equal(a, b);        // true
strictEqual(a, b);  // true

b.bytes[1] = 3;
diff(a, b)?.message; // '$.bytes[1]: 2 differs from 3'
```

CommonJS でも使えます。

```js
const { equal } = require('deepkoi');

equal(new Map([[{ id: 1 }, 'one']]), new Map([[{ id: 1 }, 'one']])); // true
```

テストでの使用例です。

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { diff } from 'deepkoi';

test('render keeps the model', () => {
  const d = diff(render(model), expected);
  assert.equal(d, undefined, d?.message);
});
```

## API

### `equal(a, b, options?) => boolean`

緩い深い等価性です。一方の値が他方の `structuredClone` によるコピーでありうる場合は常に `true` を返します。

### `strictEqual(a, b, options?) => boolean`

同じ走査を、すべての厳密フラグを有効にして行います。プロトタイプ、符号付きゼロ、symbol キー、穴、共有の形、配列とエラーの追加の独自プロパティを比較します。オプションで個々のフラグを無効にすることもできます。

### `diff(a, b, options?) => Difference | undefined`

最初の差異を返します。`equal` と同じオプションのもとで値が等しい場合は `undefined` を返します(厳密なルールにするには `{ strict: true }` を渡します)。

```ts
interface Difference {
  path: PathSegment[];        // e.g. ['users', 1, 'tags', 0]
  reason: DifferenceReason;   // 'type' | 'prototype' | 'value' | 'missing' | 'extra' | 'hole'
                              // | 'length' | 'size' | 'entry' | 'member' | 'bytes'
                              // | 'topology' | 'reference'
  a: unknown;                 // the left value at that path
  b: unknown;                 // the right value at that path
  message: string;            // '$.users[1].tags[0]: "b" differs from "c"'
}
type PathSegment = string | number | symbol | { readonly mapKey: unknown };
```

### `formatPath(path) => string`

パスをアクセサ形式の文字列に変換します。`formatPath(['cache', { mapKey: 'k' }, 'value'])` は `'$.cache.get("k").value'` になります。

### エラー

`options` がオブジェクトでも `undefined` でもない場合、`equal`、`strictEqual`、`diff` は `TypeError`(`deepkoi: options must be an object or undefined`)を投げます。`formatPath` は配列以外を渡されると `TypeError`(`deepkoi: formatPath expects an array`)を投げます。比較そのものは例外を投げませんが、例外が 2 つあります。データ内の getter や `Proxy` の trap が例外を投げる場合と、呼び出しスタックの深さを超える非循環のネスト(Node 24 のデフォルト設定で 1,000 から 10,000 階層のあたり)が `RangeError` で終わる場合です。これは他の再帰的な比較ライブラリと同じです。

### オプション

どのオプションも、デフォルト値は `strict` の値に従います。ただし `lastIndex` は例外で、明示的に有効にしない限り常に無効です。

| option | default in `equal` | default in `strictEqual` | when on |
| --- | --- | --- | --- |
| `strict` | `false` | `true` | 以下のすべてのフラグのデフォルト値を決める |
| `signedZero` | `false` | `true` | `0` と `-0` を区別する |
| `symbols` | `false` | `true` | 列挙可能な独自の symbol キーを比較する |
| `holes` | `false` | `true` | 配列の穴を `undefined` と区別する |
| `topology` | `false` | `true` | 共有参照が両側で同じ形で共有されている必要がある |
| `prototypes` | `false` | `true` | プロトタイプが同一である必要がある。配列とエラーの追加の独自プロパティも対象になる |
| `lastIndex` | `false` | `false` | `RegExp` の `lastIndex` を比較する |

## 挙動に関する注意

プリミティブは `Object.is`(ECMA-262 の SameValue)を使うので、`NaN` は `NaN` と等しくなります。緩いモードでは、`Map` や `Set` のキーと同様に `0` と `-0` は等しくなります(SameValueZero)。オブジェクトのルールは HTML の StructuredSerializeInternal アルゴリズムに従います。

| value | how it is compared |
| --- | --- |
| 通常のオブジェクト | 列挙可能な独自の文字列キーを、順序に関係なく比較する。`{ a: undefined }` は `{}` と等しくない |
| 配列 | 長さと各インデックス。`holes` が有効でない限り、穴は `undefined` と等しい |
| `Map` | サイズが同じで、さらに各エントリを比較する。プリミティブキーは SameValueZero、オブジェクトキーは深い比較で対応づける |
| `Set` | サイズが同じで、まず同一性でメンバーを対応づけ、残ったものだけ深い比較で対応づける |
| `Date` | 時刻の値。そのため無効な日付どうしは等しい |
| `RegExp` | `source` と `flags`。`lastIndex` は `{ lastIndex: true }` のときだけ |
| `ArrayBuffer`、typed array、`DataView` | 型、長さ、見えているバイト列。そのため `NaN` のペイロードや `-0` も区別される |
| `Error` | `name`、`message`、`cause`。緩いモードでは name を `structuredClone` と同じく正規化する(`Error`、`EvalError`、`RangeError`、`ReferenceError`、`SyntaxError`、`TypeError`、`URIError`、それ以外は `Error` になる) |
| ボックス化されたプリミティブ | 包まれている値 |
| `BigInt` | 値で比較 |
| 循環参照 | 必ず終了する。すでに比較中のペアは等しいとみなす |
| クラスインスタンス | 緩いモードでは独自キーで比較(クローンは通常のオブジェクトになる)。厳密モードでは同じプロトタイプが必要 |
| 関数、`Promise`、`WeakMap`、`WeakSet`、未知のホストオブジェクト | 参照で比較 |
| `URL` | 文字列で比較 |

配列の穴: 緩いモードでは `[ , 1]` と `[undefined, 1]` は等しくなります。`structuredClone` は穴を保持しますが、ほとんどのコードは両者を区別しないためです。区別したい場合は `holes` を有効にしてください。

共有: 緩いモードでは、`[s, s]`(同じオブジェクトが 2 つ)と `[{...}, {...}]`(等しい内容の 2 つのコピー)は等しくなります。`strictEqual` は参照が同じ形で共有されているかを確認します。`structuredClone` がその形を保持し、一方の要素を変更するともう一方も変わるためです。

循環参照: 緩いモードでは、展開した木が等しければ 2 つのグラフは等しくなります。そのため、1 ステップの循環と 2 ステップの循環が等しくなることがあります。厳密モードでは形が同じであることも求めます。

値が変更されることはありません。独自の getter は、通常のプロパティアクセスと同様に読み取られます。

緩いモードの既知のエッジケース: 速度を保つため、キーの確認は両側で `for...in` と `hasOwnProperty` を使ってキーを数えます。列挙不可の独自キーに、反対側の同名の列挙可能キーが対応する場合は、通過してしまうことがあります。`strictEqual` と `diff` は厳密な確認を行います。

### `node:util` の `isDeepStrictEqual` との意図的な違い

各行は Node 22 以降でテスト(`test/node-util.test.js`)により確認されています。それ以外の部分では、ランダム生成したコーパスで Node と結果が一致する必要があります。

| case | `isDeepStrictEqual` | `strictEqual` | `equal` |
| --- | --- | --- | --- |
| `[s, s]` と等しい内容の 2 つのコピー | `true` | `false` | `true` |
| `Map`、`Set`、`Date`、ボックス化されたプリミティブ、typed array の追加の独自プロパティ | `false` | `true` | `true` |
| `lastIndex` が異なる `RegExp` | `false` | `true` | `true` |
| `arguments` オブジェクトと同じキーを持つ通常のオブジェクト | `false` | `true` | `true` |
| 同じバイト列のサイズ変更可能な `ArrayBuffer` と固定サイズの `ArrayBuffer` | `true` | `false` | `true` |
| 2 つの Map で共有されるオブジェクトキー、値は入れ替え | `true` | `false` | `true` |
| 長さの異なる循環 | `false` | `false` | `true` |

そのほか、`URL` と未知のホストオブジェクトは参照または文字列で比較され、緩いモードのエラーでは正規化された name が使われます。deepkoi は Node 以外でも動作し、`diff` を備えています。

## ベンチマーク

1 秒あたりの操作数。大きいほど高速です。AMD Ryzen 7 7800X3D、Windows 10、Node v24.16.0 での 7 回の実行の中央値です。環境によって数値は変わります。他のライブラリを作業用フォルダにインストールし、`DEEPKOI_BENCH_DEPS` にそのパスを指定したうえで、`npm run bench` で自分でも実行できます。

| case | deepkoi `equal` | deepkoi `strictEqual` | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 小さいオブジェクト | 2.73M | 671.5k | 1.63M | 4.32M | 3.58M | 999.3k |
| 1,000 件のレコード(JSON 形式) | 3.0k | 663 | 1.6k | 3.9k | 3.3k | 1.0k |
| Map + Set + Date | 67.7k | 34.0k | 43.5k | 178.3k | 107.0k | 8.3k |
| Float64Array 64k | 427.6k | 386.4k | 463.7k | 5.3k | 182.1k | 17.6k |
| 1,000 件のレコード、1 件だけ異なる(インデックス 500) | 6.6k | 1.4k | 2.7k | 7.0k | 5.8k | 1.9k |

正直なまとめ: dequal と fast-deep-equal は、通常のデータや Map と Set では高速です。これは比較する項目が少ないことも一因です(次のセクションを参照)。deepkoi の `equal` は、ここでのほとんどのケースで `isDeepStrictEqual` を 1.6 倍から 1.9 倍上回ります。`strictEqual` は参照の共有のされ方を追跡するため、`equal` より遅くなります。

## サイズ

コメントと空白を除去し、名前の短縮をしていない ESM ビルドで、gzip 4.91 kB(brotli 4.39 kB)です。`npm run size` で計測しています。実際の minifier を使えばさらに小さくなります。named export はツリーシェイキング可能で、`sideEffects` は `false` です。

## 互換性

| runtime | status |
| --- | --- |
| Node.js | 18、20、22、24(CI では Linux でテストし、24 では Windows と macOS も) |
| Bun | CI でテスト済み |
| Deno | CI でテスト済み |
| ブラウザ | `structuredClone` と ES2022 に対応する任意のブラウザ |

Bun 1.3.14 の `structuredClone` には 2 つの癖があり、deepkoi はそれらを差異として正しく報告します。`Error` の `cause` が捨てられることと、同じグラフ内で `BigInt` の後に現れる後方参照が誤った値を指すことがあることです。`scripts/smoke.mjs` はどちらも回避しています。

ESM(`import`)と CommonJS(`require`)の両方を公開しており、それぞれに手書きの TypeScript 型定義があります。

## なぜ他のライブラリではないのか

ライブラリ間で答えが分かれるケースについて、各パッケージの結果を `bench/correctness.mjs` で出力したものです。期待値は deepkoi の緩いモードに基づきます。太字は異なる結果を示します。

| case | expected | deepkoi | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | --- | --- | --- | --- | --- | --- |
| Map、オブジェクトキーの順序が異なる | equal | equal | equal | equal | **not equal** | equal |
| オブジェクトの Set、順序が異なる | equal | equal | equal | equal | **not equal** | equal |
| Float64Array [NaN] vs [NaN] | equal | equal | equal | **not equal** | **not equal** | equal |
| ArrayBuffer、バイト列が異なる | not equal | not equal | not equal | not equal | **equal** | not equal |
| DataView、バイト列が異なる | not equal | not equal | not equal | not equal | **hangs** | not equal |
| Error、message が異なる | not equal | not equal | not equal | **equal** | not equal | not equal |
| Error、cause が異なる | not equal | not equal | not equal | **equal** | **equal** | **equal** |
| new Number(1) vs new Number(2) | not equal | not equal | not equal | **equal** | not equal | not equal |
| 循環参照、等しい | equal | equal | equal | **stack overflow** | **stack overflow** | equal |
| クラスインスタンスとその structuredClone | equal | equal | **not equal** | **not equal** | **not equal** | **not equal** |
| 疎な配列 [ , 1] vs [undefined, 1] | equal | equal | **not equal** | equal | equal | equal |
| 異なる 2 つの WeakMap | not equal | not equal | not equal | **equal** | **equal** | not equal |

完全な表には 22 ケースがあります。ここでは全員の結果が一致するものを省いています。クラスインスタンスの行は選択の違いであり、他のライブラリのバグではありません。node:util と lodash はそこでプロトタイプを比較します。deepkoi の `strictEqual` と同じ挙動です。

- **node:util `isDeepStrictEqual`**: 優れていて組み込みですが、Node 専用で、diff のパスがなく、一部のルールが `structuredClone` と異なります(上の表を参照)。
- **dequal**: 非常に小さく、通常のデータでは非常に高速です。エラーの message と cause、ボックス化された値、循環参照は扱いません。
- **fast-deep-equal**: JSON 形式のデータでは高速です。Map と Set は挿入順で比較され、バイナリデータには注意が必要です。
- **lodash.isequal**: 網羅的ですが、サイズが大きく、`Error` の cause は無視します。

## FAQ

**`equal()` はなぜクラスインスタンスと通常のオブジェクトを等しいと判定するのですか。**
緩いモードは `structuredClone` に従い、クラスインスタンスのコピーは通常のオブジェクトになるためです。クラスが重要な場合は `strictEqual` を使うか、`{ prototypes: true }` を渡してください。

**`strictEqual` で `[s, s]` と等しい内容の 2 つのコピーが異なるのはなぜですか。**
前者の配列では両方の要素が同じオブジェクトを指しているので、一方を変更するともう一方も変わります。`structuredClone` はこの共有を保持し、`strictEqual` もそれを確認します。無効にするには `{ topology: false }` を渡してください。

**循環データでも安全ですか。**
はい。どんな長さの循環でも、両方のモードと `diff` で必ず終了します。

**依存なしで Node.js のオブジェクトを深く比較するには?**
実行時の依存がゼロの deepkoi をインストールし、`equal(a, b)` を呼び出します。Node では `util.isDeepStrictEqual` も使えます。両者の答えが異なる箇所は上の表に載っています。

**関数と Promise が参照で比較されるのはなぜですか。**
中身を確実に比較する手段がなく、`structuredClone` もこれらを拒否するためです。

**ブラウザで動きますか。**
はい。Node の API は使いません(`Buffer` が存在するときだけ `Buffer.compare` による高速な経路を使います)。

## ウェブサイト

`docs/` のランディングページは、`npm run site` で `site/` から生成されます。[Monsoon](https://github.com/kwy404/monsoon)、[Voodoo.js](https://github.com/kwy404/Voodoo.js)、[glyphfox](https://github.com/kwy404/glyphfox) で構築されています。

## ライセンス

[MIT](../LICENSE)、copyright 2026 Alexandre Kohler
