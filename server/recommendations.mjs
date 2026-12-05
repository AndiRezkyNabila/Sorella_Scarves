import { criteriaOptions } from './preferences.mjs';

export class CriteriaBuilder {
  #criteria = {};

  option(key, value) {
    if (value) {
      if (!criteriaOptions[key]?.includes(value)) throw new RangeError(`Pilihan ${key} tidak valid.`);
      this.#criteria[key] = value;
    }
    return this;
  }

  budget(value) {
    if (value !== null && value !== undefined && value !== '') {
      const match = /^(?:Rp\s*)?(\d+|\d{1,3}(?:\.\d{3})+)$/i.exec(String(value).trim());
      const amount = match ? Number(match[1].replaceAll('.', '')) : NaN;
      if (!Number.isSafeInteger(amount)) throw new RangeError('Harga maksimal harus berupa rupiah utuh, misalnya 75000 atau 75.000.');
      this.#criteria.budget = amount;
    }
    return this;
  }

  build() { return Object.freeze({ sort: 'match', ...this.#criteria }); }
}

const byPrice = (first, second) => first.price - second.price || first.name.localeCompare(second.name, 'id');
const strategies = { price: byPrice, match: (first, second) => second.score - first.score || byPrice(first, second) };

export class RecommendationFacade {
  constructor(loadCatalog) { this.loadCatalog = loadCatalog; }

  async search(criteria) {
    const catalog = await this.loadCatalog();
    const results = [];
    for (const product of catalog) {
      if (product.price > (criteria.budget ?? Infinity) || (criteria.shape && product.shape !== criteria.shape)) continue;
      const available = product.variants.filter(variant => variant.stock > 0);
      if (!available.length) continue;
      const preferred = product.variants.find(variant => variant.color === criteria.color);
      const alternative = Boolean(criteria.color && !preferred?.stock);
      const reasons = [];
      if (product.occasions.includes(criteria.occasion)) reasons.push(`Untuk ${criteria.occasion.toLowerCase()}`);
      if (product.traits.includes(criteria.trait)) reasons.push(criteria.trait);
      if (preferred?.stock) reasons.push(`Warna ${criteria.color}`);
      const score = reasons.length;
      if (criteria.budget !== undefined) reasons.push('Sesuai anggaran');
      results.push({ ...product, score, reasons, alternative,
        displayColor: (!alternative && preferred ? preferred : available[0]).color,
        notice: alternative ? `${criteria.color} ${preferred ? 'habis' : 'tidak tersedia'}. Alternatif: ${available[0].color}.` : '' });
    }
    return results.sort(strategies[criteria.sort]);
  }
}