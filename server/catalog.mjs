export const products = [
  {
    id: 'voal-hitam', name: 'Segi Empat Voal', shape: 'Segi empat', material: 'Voal', price: 70000,
    description: 'Voal hitam dengan tekstur matte dan lipatan tegas untuk tampilan sehari-hari.',
    occasions: ['Kuliah', 'Kerja'], traits: ['Mudah dibentuk', 'Ringan'],
    variants: [
      { color: 'Hitam', hex: '#252322', stock: 2, image: '/images/voal-hitam.jpg' },
      { color: 'Sage', hex: '#a5b09a', stock: 0, image: null }
    ]
  },
  {
    id: 'pashmina-harian', name: 'Pashmina Harian', shape: 'Pashmina', material: 'Pashmina matte', price: 55000,
    description: 'Pashmina panjang berwarna sage, dengan lipatan lembut dan ujung yang jatuh ringan.',
    occasions: ['Kuliah', 'Santai'], traits: ['Ringan', 'Jatuh lembut'],
    variants: [{ color: 'Sage', hex: '#a5b09a', stock: 5, image: '/images/pashmina-sage.jpg' }]
  },
  {
    id: 'voal-premium', name: 'Voal Premium', shape: 'Segi empat', material: 'Voal premium', price: 85000,
    description: 'Voal sage dengan tepi berkelim halus dan permukaan matte yang rapi.',
    occasions: ['Kerja', 'Formal', 'Kuliah'], traits: ['Mudah dibentuk', 'Ringan'],
    variants: [{ color: 'Sage', hex: '#a5b09a', stock: 3, image: '/images/voal-premium-sage.jpg' }]
  }
];