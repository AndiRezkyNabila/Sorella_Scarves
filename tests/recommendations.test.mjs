import test from 'node:test';
import assert from 'node:assert/strict';
import { products } from '../server/catalog.mjs';
import { CriteriaBuilder, RecommendationFacade } from '../server/recommendations.mjs';

const search = new RecommendationFacade(async () => products);

test('Indonesian rupiah budgets match plain digits, without silently accepting malformed amounts', async () => {
  for (const value of ['75000', '75.000', 'Rp75.000', ' Rp 75.000 ']) {
    const criteria = new CriteriaBuilder().budget(value).build();
    assert.equal(criteria.budget, 75000);
    assert.deepEqual((await search.search(criteria)).map(item => item.price), [55000, 70000]);
  }
  assert.equal(new CriteriaBuilder().budget('1.250.000').build().budget, 1250000);
  assert.equal(new CriteriaBuilder().budget('').build().budget, undefined);
  for (const invalid of ['75.00', '-1', '7e4', 'Rp', '1,50', '9007199254740992']) {
    assert.throws(() => new CriteriaBuilder().budget(invalid), RangeError);
  }
});

test('budget excludes premium and out-of-stock sage is explicitly an alternative', async () => {
  const criteria = new CriteriaBuilder().budget('75000').option('occasion', 'Kuliah').option('trait', 'Mudah dibentuk').option('color', 'Sage').build();
  const results = await search.search(criteria);
  assert.deepEqual(results.map(product => product.price), [55000, 70000]);
  assert.equal(results[0].alternative, false);
  assert.equal(results[1].notice, 'Sage habis. Alternatif: Hitam.');
  assert.equal(results[1].displayColor, 'Hitam');
  assert.equal(products[0].variants[1].stock, 0);
});

test('ranking prioritizes matches, while price strategy orders by price', async () => {
  const builder = new CriteriaBuilder().budget(75000).option('occasion', 'Kuliah').option('trait', 'Mudah dibentuk');
  assert.equal((await search.search(builder.build()))[0].price, 70000);
  assert.equal((await search.search(builder.option('sort', 'price').build()))[0].price, 55000);
});

test('zero budget, exhausted stock and invalid criteria', async () => {
  assert.deepEqual(await search.search(new CriteriaBuilder().budget(0).build()), []);
  const empty = new RecommendationFacade(async () => [{ ...products[0], variants: [{ color: 'Sage', stock: 0 }] }]);
  assert.deepEqual(await empty.search(new CriteriaBuilder().build()), []);
  assert.throws(() => new CriteriaBuilder().budget('-1'), RangeError);
  assert.throws(() => new CriteriaBuilder().option('color', 'x'), RangeError);
});