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
  <a href="../README.md">English</a> | Português | <a href="README.es.md">Español</a> | <a href="README.ja.md">日本語</a>
</p>

**deepkoi** é uma biblioteca de comparação profunda (deep equal) para JavaScript e TypeScript que compara objetos, arrays, `Map`, `Set`, typed arrays, `ArrayBuffer`, `DataView`, `Date`, `RegExp`, erros, referências circulares e referências compartilhadas, seguindo as mesmas regras do `structuredClone`. Não tem dependências, roda em Node, Bun, Deno e navegadores, e a função `diff` mostra o caminho exato onde dois valores diferem.

A regra é simples: se o `structuredClone` mantém um detalhe, o deepkoi o compara. Se a cópia o descarta, o `equal` também o ignora. Assim, `equal(x, structuredClone(x))` é `true` para todo valor que o clone aceita, e o `strictEqual` acrescenta os detalhes que uma cópia não distingue, como protótipos, o sinal do zero, buracos em arrays e a forma como as referências são compartilhadas.

Site e playground: https://kwy404.github.io/deepkoi/

## Instalação

```sh
npm i deepkoi
```

```sh
bun add deepkoi
deno add npm:deepkoi
```

## Início rápido

```js
import { equal, strictEqual, diff } from 'deepkoi';

const a = { tags: new Set(['koi']), at: new Date(0), bytes: new Uint8Array([1, 2]) };
const b = structuredClone(a);

equal(a, b);        // true
strictEqual(a, b);  // true

b.bytes[1] = 3;
diff(a, b)?.message; // '$.bytes[1]: 2 differs from 3'
```

CommonJS também funciona:

```js
const { equal } = require('deepkoi');

equal(new Map([[{ id: 1 }, 'one']]), new Map([[{ id: 1 }, 'one']])); // true
```

Em um teste:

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

Igualdade profunda flexível: `true` sempre que um valor puder ser uma cópia do outro feita com `structuredClone`.

### `strictEqual(a, b, options?) => boolean`

O mesmo percurso com todas as flags estritas ativas: protótipos, zero com sinal, chaves symbol, buracos, forma de compartilhamento e propriedades próprias extras em arrays e erros. As opções ainda podem desativar flags individuais.

### `diff(a, b, options?) => Difference | undefined`

A primeira diferença, ou `undefined` quando os valores são iguais sob as mesmas opções do `equal` (passe `{ strict: true }` para as regras estritas).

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

Transforma um caminho em uma cadeia de acessos: `formatPath(['cache', { mapKey: 'k' }, 'value'])` resulta em `'$.cache.get("k").value'`.

### Erros

`equal`, `strictEqual` e `diff` lançam um `TypeError` (`deepkoi: options must be an object or undefined`) quando `options` não é um objeto nem `undefined`. `formatPath` lança um `TypeError` (`deepkoi: formatPath expects an array`) para qualquer coisa que não seja um array. A comparação em si não lança erros, com duas exceções: um getter ou uma trap de `Proxy` nos seus dados que lance, e um aninhamento acíclico mais profundo que a pilha de chamadas (entre 1,000 e 10,000 níveis no Node 24 com as configurações padrão), que termina em um `RangeError`, como em outros comparadores recursivos.

### Opções

Toda opção tem como padrão o valor de `strict`, exceto `lastIndex`, que fica sempre desativada a menos que você a ative.

| option | default in `equal` | default in `strictEqual` | when on |
| --- | --- | --- | --- |
| `strict` | `false` | `true` | define o padrão de todas as flags abaixo |
| `signedZero` | `false` | `true` | `0` e `-0` diferem |
| `symbols` | `false` | `true` | chaves symbol próprias enumeráveis são comparadas |
| `holes` | `false` | `true` | um buraco de array difere de `undefined` |
| `topology` | `false` | `true` | referências compartilhadas devem ser compartilhadas da mesma forma nos dois lados |
| `prototypes` | `false` | `true` | os protótipos devem ser idênticos; propriedades próprias extras em arrays e erros contam |
| `lastIndex` | `false` | `false` | o `lastIndex` do `RegExp` é comparado |

## Notas de comportamento

Primitivos usam `Object.is` (SameValue do ECMA-262), então `NaN` é igual a `NaN`. No modo flexível, `0` e `-0` são iguais (SameValueZero), como nas chaves de `Map` e `Set`. As regras para objetos seguem o algoritmo StructuredSerializeInternal do HTML.

| value | how it is compared |
| --- | --- |
| objetos simples | chaves string próprias enumeráveis, em qualquer ordem; `{ a: undefined }` não é `{}` |
| arrays | tamanho e cada índice; buracos são iguais a `undefined`, a menos que `holes` esteja ativa |
| `Map` | mesmo tamanho, depois cada entrada: chaves primitivas por SameValueZero, chaves de objeto pareadas por igualdade profunda |
| `Set` | mesmo tamanho, membros pareados primeiro por identidade, depois pareamento profundo só para o que sobrou |
| `Date` | valor de tempo, então duas datas inválidas são iguais |
| `RegExp` | `source` e `flags`; `lastIndex` só com `{ lastIndex: true }` |
| `ArrayBuffer`, typed arrays, `DataView` | tipo, tamanho e os bytes visíveis, então payloads de `NaN` e `-0` contam |
| `Error` | `name`, `message` e `cause`; no modo flexível os nomes são normalizados como no `structuredClone` (`Error`, `EvalError`, `RangeError`, `ReferenceError`, `SyntaxError`, `TypeError`, `URIError`, qualquer outro vira `Error`) |
| primitivos encapsulados | o valor encapsulado |
| `BigInt` | por valor |
| ciclos | sempre terminam; um par que já está sendo comparado é assumido como igual |
| instâncias de classe | pelas chaves próprias no modo flexível (um clone é um objeto simples); mesmo protótipo no modo estrito |
| funções, `Promise`, `WeakMap`, `WeakSet`, objetos do host desconhecidos | por referência |
| `URL` | pela sua string |

Buracos em arrays: `[ , 1]` e `[undefined, 1]` são iguais no modo flexível porque o `structuredClone` mantém o buraco, mas a maior parte do código não os distingue; ative `holes` para separá-los.

Compartilhamento: `[s, s]` (o mesmo objeto duas vezes) e `[{...}, {...}]` (duas cópias iguais) são iguais no modo flexível. O `strictEqual` verifica se as referências são compartilhadas da mesma forma, porque o `structuredClone` preserva essa forma e alterar uma posição altera a outra.

Ciclos: no modo flexível, dois grafos são iguais quando suas árvores desdobradas são iguais, então um ciclo de um passo pode ser igual a um ciclo de dois passos. O modo estrito também exige a mesma forma.

Os valores nunca são modificados. Getters próprios são lidos, como qualquer acesso a propriedade faria.

Caso limite conhecido no modo flexível: para continuar rápido, a checagem de chaves conta as chaves com `for...in` e `hasOwnProperty` nos dois lados. Uma chave própria não enumerável que tenha uma gêmea enumerável com o mesmo nome do outro lado pode passar. `strictEqual` e `diff` usam a checagem exata.

### Diferenças intencionais em relação ao `isDeepStrictEqual` do `node:util`

Cada linha é verificada por um teste (`test/node-util.test.js`) no Node 22 e posteriores. Em todo o resto, um corpus aleatório precisa concordar com o Node.

| case | `isDeepStrictEqual` | `strictEqual` | `equal` |
| --- | --- | --- | --- |
| `[s, s]` vs duas cópias iguais | `true` | `false` | `true` |
| propriedade própria extra em `Map`, `Set`, `Date`, primitivo encapsulado ou typed array | `false` | `true` | `true` |
| `RegExp` com `lastIndex` diferente | `false` | `true` | `true` |
| objeto `arguments` vs objeto simples com as mesmas chaves | `false` | `true` | `true` |
| `ArrayBuffer` redimensionável vs fixo com os mesmos bytes | `true` | `false` | `true` |
| chaves de objeto compartilhadas por dois maps, valores trocados | `true` | `false` | `true` |
| ciclos de tamanhos diferentes | `false` | `false` | `true` |

Além disso: `URL` e objetos do host desconhecidos são comparados por referência ou string, e erros no modo flexível usam nomes normalizados. O deepkoi roda fora do Node e adiciona `diff`.

## Benchmarks

Operações por segundo, quanto maior melhor. Mediana de 7 execuções em AMD Ryzen 7 7800X3D, Windows 10, Node v24.16.0. Seus números vão variar. Rode você mesmo com `npm run bench`, depois de instalar as outras bibliotecas em uma pasta temporária e apontar `DEEPKOI_BENCH_DEPS` para ela.

| case | deepkoi `equal` | deepkoi `strictEqual` | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| objeto pequeno | 2.73M | 671.5k | 1.63M | 4.32M | 3.58M | 999.3k |
| 1,000 registros (estilo JSON) | 3.0k | 663 | 1.6k | 3.9k | 3.3k | 1.0k |
| Map + Set + Date | 67.7k | 34.0k | 43.5k | 178.3k | 107.0k | 8.3k |
| Float64Array 64k | 427.6k | 386.4k | 463.7k | 5.3k | 182.1k | 17.6k |
| 1,000 registros, um difere (índice 500) | 6.6k | 1.4k | 2.7k | 7.0k | 5.8k | 1.9k |

O resumo honesto: dequal e fast-deep-equal são mais rápidos em dados simples e em Maps e Sets, em parte porque checam menos (veja a próxima seção). O `equal` do deepkoi supera o `isDeepStrictEqual` na maioria dos casos aqui, de 1,6 a 1,9 vez. O `strictEqual` é mais lento que o `equal` porque rastreia como as referências são compartilhadas.

## Tamanho

4,91 kB gzip (4,39 kB brotli) para o build ESM sem comentários e espaços em branco e sem renomear identificadores, medido por `npm run size`. Um minificador de verdade vai fazer melhor. Os exports nomeados são compatíveis com tree shaking e `sideEffects` é `false`.

## Compatibilidade

| runtime | status |
| --- | --- |
| Node.js | 18, 20, 22 e 24 (testado no CI em Linux, mais Windows e macOS no 24) |
| Bun | testado no CI |
| Deno | testado no CI |
| navegadores | qualquer navegador com `structuredClone` e ES2022 |

O Bun 1.3.14 tem duas peculiaridades no `structuredClone` que o deepkoi reporta corretamente como diferenças: ele descarta o `cause` de `Error`, e uma referência de volta que aparece depois de um `BigInt` no mesmo grafo pode apontar para o valor errado. O `scripts/smoke.mjs` contorna as duas.

ESM (`import`) e CommonJS (`require`) são publicados, com tipos TypeScript escritos à mão para cada um.

## Por que não outra biblioteca?

Respostas de cada pacote em casos em que as bibliotecas divergem, geradas por `bench/correctness.mjs`. As respostas esperadas seguem o modo flexível do deepkoi; negrito marca uma resposta diferente.

| case | expected | deepkoi | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | --- | --- | --- | --- | --- | --- |
| Map, chaves de objeto em outra ordem | equal | equal | equal | equal | **not equal** | equal |
| Set de objetos, em outra ordem | equal | equal | equal | equal | **not equal** | equal |
| Float64Array [NaN] vs [NaN] | equal | equal | equal | **not equal** | **not equal** | equal |
| ArrayBuffer, bytes diferentes | not equal | not equal | not equal | not equal | **equal** | not equal |
| DataView, bytes diferentes | not equal | not equal | not equal | not equal | **hangs** | not equal |
| Error, mensagem diferente | not equal | not equal | not equal | **equal** | not equal | not equal |
| Error, cause diferente | not equal | not equal | not equal | **equal** | **equal** | **equal** |
| new Number(1) vs new Number(2) | not equal | not equal | not equal | **equal** | not equal | not equal |
| circular, igual | equal | equal | equal | **stack overflow** | **stack overflow** | equal |
| instância de classe vs seu structuredClone | equal | equal | **not equal** | **not equal** | **not equal** | **not equal** |
| esparso [ , 1] vs [undefined, 1] | equal | equal | **not equal** | equal | equal | equal |
| dois WeakMaps diferentes | not equal | not equal | not equal | **equal** | **equal** | not equal |

A tabela completa tem 22 casos; aqueles em que todos concordam ficaram de fora. A linha da instância de classe é uma escolha, não um bug nas outras: node:util e lodash comparam protótipos ali, como o `strictEqual` do deepkoi.

- **node:util `isDeepStrictEqual`**: excelente e já embutido, mas só para Node, sem caminho de diff e com algumas regras diferentes do `structuredClone` (listadas acima).
- **dequal**: minúsculo e muito rápido em dados simples. Ignora mensagens e causes de erros, valores encapsulados e ciclos.
- **fast-deep-equal**: rápido em dados no formato JSON. Maps e Sets são comparados na ordem de inserção, e dados binários exigem cuidado.
- **lodash.isequal**: completo, mas maior, e ignora o `cause` de `Error`.

## FAQ

**Por que `equal()` diz que uma instância de classe é igual a um objeto simples?**
O modo flexível segue o `structuredClone`, e a cópia de uma instância de classe é um objeto simples. Use `strictEqual`, ou passe `{ prototypes: true }`, quando a classe importar.

**Por que `[s, s]` e duas cópias iguais são diferentes no `strictEqual`?**
No primeiro array, os dois slots guardam o mesmo objeto, então alterar um altera o outro. O `structuredClone` mantém esse compartilhamento e o `strictEqual` o verifica. Passe `{ topology: false }` para desativar.

**É seguro com dados circulares?**
Sim. Ciclos de qualquer tamanho terminam, nos dois modos e no `diff`.

**Como comparar dois objetos em profundidade no Node.js sem dependências?**
Instale o deepkoi, que não tem dependências em runtime, e chame `equal(a, b)`. O `util.isDeepStrictEqual` também funciona no Node; a tabela acima lista onde as duas respostas diferem.

**Por que funções e Promises são comparadas por referência?**
Não há nada dentro delas que possa ser comparado de forma confiável, e o `structuredClone` também as recusa.

**Funciona no navegador?**
Sim. Não usa APIs do Node (só segue um caminho mais rápido via `Buffer.compare` quando `Buffer` existe).

## Site

A landing page em `docs/` é gerada por `npm run site` a partir de `site/`. Foi construída com [Monsoon](https://github.com/kwy404/monsoon), [Voodoo.js](https://github.com/kwy404/Voodoo.js) e [glyphfox](https://github.com/kwy404/glyphfox).

## Licença

[MIT](../LICENSE), copyright 2026 Alexandre Kohler
