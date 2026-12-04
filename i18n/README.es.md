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
  <a href="../README.md">English</a> | <a href="README.pt.md">Português</a> | Español | <a href="README.ja.md">日本語</a>
</p>

**deepkoi** es una librería de comparación profunda (deep equal) para JavaScript y TypeScript que compara objetos, arrays, `Map`, `Set`, typed arrays, `ArrayBuffer`, `DataView`, `Date`, `RegExp`, errores, referencias circulares y referencias compartidas, siguiendo las mismas reglas que `structuredClone`. No tiene dependencias, funciona en Node, Bun, Deno y navegadores, y su función `diff` indica la ruta exacta donde dos valores difieren.

La regla es simple: si `structuredClone` conserva un detalle, deepkoi lo compara. Si la copia lo descarta, `equal` también lo ignora. Así, `equal(x, structuredClone(x))` es `true` para todo valor que el clon acepta, y `strictEqual` añade los detalles que una copia no distingue, como los prototipos, el signo del cero, los huecos en arrays y la forma en que se comparten las referencias.

Sitio web y playground: https://kwy404.github.io/deepkoi/

## Instalación

```sh
npm i deepkoi
```

```sh
bun add deepkoi
deno add npm:deepkoi
```

## Inicio rápido

```js
import { equal, strictEqual, diff } from 'deepkoi';

const a = { tags: new Set(['koi']), at: new Date(0), bytes: new Uint8Array([1, 2]) };
const b = structuredClone(a);

equal(a, b);        // true
strictEqual(a, b);  // true

b.bytes[1] = 3;
diff(a, b)?.message; // '$.bytes[1]: 2 differs from 3'
```

CommonJS también funciona:

```js
const { equal } = require('deepkoi');

equal(new Map([[{ id: 1 }, 'one']]), new Map([[{ id: 1 }, 'one']])); // true
```

En un test:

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

Igualdad profunda laxa: `true` siempre que un valor pueda ser una copia del otro hecha con `structuredClone`.

### `strictEqual(a, b, options?) => boolean`

El mismo recorrido con todas las opciones estrictas activadas: prototipos, cero con signo, claves symbol, huecos, forma de compartición y propiedades propias extra en arrays y errores. Las opciones aún pueden desactivar flags individuales.

### `diff(a, b, options?) => Difference | undefined`

La primera diferencia, o `undefined` cuando los valores son iguales con las mismas opciones que `equal` (pasa `{ strict: true }` para las reglas estrictas).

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

Convierte una ruta en una cadena de accesos: `formatPath(['cache', { mapKey: 'k' }, 'value'])` da `'$.cache.get("k").value'`.

### Errores

`equal`, `strictEqual` y `diff` lanzan un `TypeError` (`deepkoi: options must be an object or undefined`) cuando `options` no es un objeto ni `undefined`. `formatPath` lanza un `TypeError` (`deepkoi: formatPath expects an array`) con cualquier cosa que no sea un array. La comparación en sí no lanza errores, con dos excepciones: un getter o una trap de `Proxy` en tus datos que lance, y un anidamiento acíclico más profundo que la pila de llamadas (entre 1,000 y 10,000 niveles en Node 24 con la configuración por defecto), que termina en un `RangeError`, como en otros comparadores recursivos.

### Opciones

Cada opción toma por defecto el valor de `strict`, excepto `lastIndex`, que siempre está desactivada a menos que la actives.

| option | default in `equal` | default in `strictEqual` | when on |
| --- | --- | --- | --- |
| `strict` | `false` | `true` | fija el valor por defecto de todas las flags siguientes |
| `signedZero` | `false` | `true` | `0` y `-0` difieren |
| `symbols` | `false` | `true` | se comparan las claves symbol propias enumerables |
| `holes` | `false` | `true` | un hueco de array difiere de `undefined` |
| `topology` | `false` | `true` | las referencias compartidas deben compartirse igual en ambos lados |
| `prototypes` | `false` | `true` | los prototipos deben ser idénticos; cuentan las propiedades propias extra en arrays y errores |
| `lastIndex` | `false` | `false` | se compara el `lastIndex` de `RegExp` |

## Notas de comportamiento

Los primitivos usan `Object.is` (SameValue de ECMA-262), así que `NaN` es igual a `NaN`. En modo laxo `0` y `-0` son iguales (SameValueZero), como en las claves de `Map` y `Set`. Las reglas para objetos siguen el algoritmo StructuredSerializeInternal de HTML.

| value | how it is compared |
| --- | --- |
| objetos planos | claves string propias enumerables, en cualquier orden; `{ a: undefined }` no es `{}` |
| arrays | longitud y cada índice; los huecos son iguales a `undefined` salvo que `holes` esté activada |
| `Map` | mismo tamaño y luego cada entrada: claves primitivas por SameValueZero, claves de objeto emparejadas por igualdad profunda |
| `Set` | mismo tamaño, miembros emparejados primero por identidad y después por emparejamiento profundo solo para lo que sobra |
| `Date` | valor de tiempo, así que dos fechas inválidas son iguales |
| `RegExp` | `source` y `flags`; `lastIndex` solo con `{ lastIndex: true }` |
| `ArrayBuffer`, typed arrays, `DataView` | tipo, longitud y los bytes visibles, así que los payloads de `NaN` y el `-0` cuentan |
| `Error` | `name`, `message` y `cause`; en modo laxo los nombres se normalizan como en `structuredClone` (`Error`, `EvalError`, `RangeError`, `ReferenceError`, `SyntaxError`, `TypeError`, `URIError`, cualquier otro pasa a `Error`) |
| primitivos envueltos | el valor envuelto |
| `BigInt` | por valor |
| ciclos | siempre terminan; un par que ya se está comparando se da por igual |
| instancias de clase | por claves propias en modo laxo (un clon es un objeto plano); mismo prototipo en modo estricto |
| funciones, `Promise`, `WeakMap`, `WeakSet`, objetos del host desconocidos | por referencia |
| `URL` | por su string |

Huecos en arrays: `[ , 1]` y `[undefined, 1]` son iguales en modo laxo porque `structuredClone` conserva el hueco, pero casi todo el código no los distingue; activa `holes` para separarlos.

Compartición: `[s, s]` (el mismo objeto dos veces) y `[{...}, {...}]` (dos copias iguales) son iguales en modo laxo. `strictEqual` comprueba que las referencias se compartan de la misma forma, porque `structuredClone` preserva esa forma y modificar una posición cambia la otra.

Ciclos: en modo laxo dos grafos son iguales cuando sus árboles desplegados son iguales, así que un ciclo de un paso puede ser igual a un ciclo de dos pasos. El modo estricto exige además la misma forma.

Los valores nunca se mutan. Los getters propios se leen, como haría cualquier acceso a una propiedad.

Caso límite conocido en modo laxo: para seguir siendo rápida, la comprobación de claves cuenta las claves con `for...in` y `hasOwnProperty` en ambos lados. Una clave propia no enumerable que tenga una gemela enumerable con el mismo nombre en el otro lado puede pasar. `strictEqual` y `diff` usan la comprobación exacta.

### Diferencias intencionadas con `isDeepStrictEqual` de `node:util`

Cada fila está verificada por un test (`test/node-util.test.js`) en Node 22 y posteriores. En todo lo demás, un corpus aleatorio debe coincidir con Node.

| case | `isDeepStrictEqual` | `strictEqual` | `equal` |
| --- | --- | --- | --- |
| `[s, s]` vs dos copias iguales | `true` | `false` | `true` |
| propiedad propia extra en un `Map`, `Set`, `Date`, primitivo envuelto o typed array | `false` | `true` | `true` |
| `RegExp` con otro `lastIndex` | `false` | `true` | `true` |
| objeto `arguments` vs objeto plano con las mismas claves | `false` | `true` | `true` |
| `ArrayBuffer` redimensionable vs fijo con los mismos bytes | `true` | `false` | `true` |
| claves de objeto compartidas por dos maps, valores intercambiados | `true` | `false` | `true` |
| ciclos de distinta longitud | `false` | `false` | `true` |

Además: `URL` y los objetos del host desconocidos se comparan por referencia o string, y los errores en modo laxo usan nombres normalizados. deepkoi funciona fuera de Node y añade `diff`.

## Benchmarks

Operaciones por segundo, más es mejor. Mediana de 7 ejecuciones en AMD Ryzen 7 7800X3D, Windows 10, Node v24.16.0. Tus números serán distintos. Ejecútalo tú mismo con `npm run bench`, después de instalar las otras librerías en una carpeta temporal y apuntar `DEEPKOI_BENCH_DEPS` a ella.

| case | deepkoi `equal` | deepkoi `strictEqual` | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| objeto pequeño | 2.73M | 671.5k | 1.63M | 4.32M | 3.58M | 999.3k |
| 1,000 registros (estilo JSON) | 3.0k | 663 | 1.6k | 3.9k | 3.3k | 1.0k |
| Map + Set + Date | 67.7k | 34.0k | 43.5k | 178.3k | 107.0k | 8.3k |
| Float64Array 64k | 427.6k | 386.4k | 463.7k | 5.3k | 182.1k | 17.6k |
| 1,000 registros, uno difiere (índice 500) | 6.6k | 1.4k | 2.7k | 7.0k | 5.8k | 1.9k |

El resumen honesto: dequal y fast-deep-equal son más rápidos con datos planos y con Maps y Sets, en parte porque comprueban menos (mira la sección siguiente). El `equal` de deepkoi supera a `isDeepStrictEqual` en la mayoría de los casos aquí, entre 1,6 y 1,9 veces. `strictEqual` es más lento que `equal` porque rastrea cómo se comparten las referencias.

## Tamaño

4,91 kB gzip (4,39 kB brotli) para el build ESM sin comentarios ni espacios en blanco y sin renombrar identificadores, medido con `npm run size`. Un minificador real lo hará mejor. Los exports con nombre admiten tree shaking y `sideEffects` es `false`.

## Compatibilidad

| runtime | status |
| --- | --- |
| Node.js | 18, 20, 22 y 24 (probado en CI en Linux, más Windows y macOS en 24) |
| Bun | probado en CI |
| Deno | probado en CI |
| navegadores | cualquier navegador con `structuredClone` y ES2022 |

Bun 1.3.14 tiene dos rarezas en `structuredClone` que deepkoi reporta correctamente como diferencias: descarta el `cause` de `Error`, y una referencia hacia atrás que aparece después de un `BigInt` en el mismo grafo puede apuntar al valor equivocado. `scripts/smoke.mjs` sortea ambas.

Se publican ESM (`import`) y CommonJS (`require`), con tipos de TypeScript escritos a mano para cada uno.

## ¿Por qué no otra librería?

Respuestas de cada paquete en casos donde las librerías discrepan, generadas por `bench/correctness.mjs`. Las respuestas esperadas siguen el modo laxo de deepkoi; la negrita marca una respuesta distinta.

| case | expected | deepkoi | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | --- | --- | --- | --- | --- | --- |
| Map, claves de objeto en otro orden | equal | equal | equal | equal | **not equal** | equal |
| Set de objetos, en otro orden | equal | equal | equal | equal | **not equal** | equal |
| Float64Array [NaN] vs [NaN] | equal | equal | equal | **not equal** | **not equal** | equal |
| ArrayBuffer, bytes distintos | not equal | not equal | not equal | not equal | **equal** | not equal |
| DataView, bytes distintos | not equal | not equal | not equal | not equal | **hangs** | not equal |
| Error, mensaje distinto | not equal | not equal | not equal | **equal** | not equal | not equal |
| Error, cause distinta | not equal | not equal | not equal | **equal** | **equal** | **equal** |
| new Number(1) vs new Number(2) | not equal | not equal | not equal | **equal** | not equal | not equal |
| circular, igual | equal | equal | equal | **stack overflow** | **stack overflow** | equal |
| instancia de clase vs su structuredClone | equal | equal | **not equal** | **not equal** | **not equal** | **not equal** |
| disperso [ , 1] vs [undefined, 1] | equal | equal | **not equal** | equal | equal | equal |
| dos WeakMaps distintos | not equal | not equal | not equal | **equal** | **equal** | not equal |

La tabla completa tiene 22 casos; aquí se omiten aquellos en los que todos coinciden. La fila de la instancia de clase es una decisión, no un fallo de las otras: node:util y lodash comparan prototipos ahí, igual que `strictEqual` de deepkoi.

- **node:util `isDeepStrictEqual`**: excelente y ya incluido, pero solo para Node, sin ruta de diff y con algunas reglas distintas de `structuredClone` (listadas arriba).
- **dequal**: diminuto y muy rápido con datos planos. Omite mensajes y causes de errores, valores envueltos y ciclos.
- **fast-deep-equal**: rápido con datos con forma de JSON. Maps y Sets se comparan en orden de inserción, y los datos binarios requieren cuidado.
- **lodash.isequal**: minucioso, pero más grande, e ignora el `cause` de `Error`.

## FAQ

**¿Por qué `equal()` dice que una instancia de clase es igual a un objeto plano?**
El modo laxo sigue a `structuredClone`, y la copia de una instancia de clase es un objeto plano. Usa `strictEqual`, o pasa `{ prototypes: true }`, cuando importe la clase.

**¿Por qué `[s, s]` y dos copias iguales son distintos en `strictEqual`?**
En el primer array ambas posiciones contienen el mismo objeto, así que cambiar una cambia la otra. `structuredClone` conserva esa compartición y `strictEqual` la comprueba. Pasa `{ topology: false }` para desactivarlo.

**¿Es seguro con datos circulares?**
Sí. Los ciclos de cualquier longitud terminan, en ambos modos y en `diff`.

**¿Cómo comparo dos objetos en profundidad en Node.js sin dependencias?**
Instala deepkoi, que no tiene dependencias en runtime, y llama a `equal(a, b)`. `util.isDeepStrictEqual` también funciona en Node; la tabla anterior indica dónde difieren las dos respuestas.

**¿Por qué las funciones y las Promises se comparan por referencia?**
No hay nada dentro de ellas que se pueda comparar de forma fiable, y `structuredClone` también las rechaza.

**¿Funciona en el navegador?**
Sí. No usa APIs de Node (solo toma un camino más rápido con `Buffer.compare` cuando existe `Buffer`).

## Sitio web

La landing page de `docs/` se genera con `npm run site` a partir de `site/`. Está construida con [Monsoon](https://github.com/kwy404/monsoon), [Voodoo.js](https://github.com/kwy404/Voodoo.js) y [glyphfox](https://github.com/kwy404/glyphfox).

## Licencia

[MIT](../LICENSE), copyright 2026 Alexandre Kohler
