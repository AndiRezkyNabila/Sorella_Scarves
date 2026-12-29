export const products = [

  // ======================================
  // PRODUK LAMA
  // ======================================

  // 1. SEGI EMPAT VOAL

  {
    id: 'voal-hitam',
    name: 'Segi Empat Voal',
    shape: 'Segi empat',
    material: 'Voal',
    price: 70000,
    description: 'Voal hitam dengan tekstur matte dan lipatan tegas untuk tampilan sehari-hari.',
    occasions: ['Kuliah', 'Kerja'],
    traits: ['Mudah dibentuk', 'Ringan'],

    variants: [
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 2,
        image: '/images/voal-hitam.jpg'
      },
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 0,
        image: null
      }
    ]
  },

  // 2. PASHMINA HARIAN

  {
    id: 'pashmina-harian',
    name: 'Pashmina Harian',
    shape: 'Pashmina',
    material: 'Pashmina matte',
    price: 55000,
    description: 'Pashmina panjang berwarna sage, dengan lipatan lembut dan ujung yang jatuh ringan.',
    occasions: ['Kuliah', 'Santai'],
    traits: ['Ringan', 'Jatuh lembut'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 5,
        image: '/images/pashmina-sage.jpg'
      }
    ]
  },

  // 3. VOAL PREMIUM

  {
    id: 'voal-premium',
    name: 'Voal Premium',
    shape: 'Segi empat',
    material: 'Voal premium',
    price: 85000,
    description: 'Voal sage dengan tepi berkelim halus dan permukaan matte yang rapi.',
    occasions: ['Kerja', 'Formal', 'Kuliah'],
    traits: ['Mudah dibentuk', 'Ringan'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 3,
        image: '/images/voal-premium-sage.jpg'
      }
    ]
  },

  // ======================================
  // KOLEKSI PASHMINA MOTIF
  // ======================================

  // 4. PASHMINA FLORAL

  {
    id: 'pashmina-floral',
    name: 'Pashmina Floral',
    shape: 'Pashmina',
    material: 'Chiffon Premium',
    price: 85000,
    description: 'Pashmina dengan motif bunga yang lembut, feminin, dan elegan. Cocok untuk aktivitas sehari-hari maupun acara formal.',
    occasions: ['Kuliah', 'Santai', 'Formal'],
    traits: ['Ringan', 'Jatuh lembut'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 20,
        image: '/images/pashmina-floral-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 15,
        image: '/images/pashmina-floral-hitam.jpg'
      }
    ]
  },

  // 5. PASHMINA ABSTRACT

  {
    id: 'pashmina-abstract',
    name: 'Pashmina Abstract',
    shape: 'Pashmina',
    material: 'Voal Premium',
    price: 89000,
    description: 'Pashmina dengan motif abstrak modern yang memberikan kesan unik, stylish, dan elegan.',
    occasions: ['Kuliah', 'Kerja', 'Santai'],
    traits: ['Mudah dibentuk', 'Ringan'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 18,
        image: '/images/pashmina-abstract-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 20,
        image: '/images/pashmina-abstract-hitam.jpg'
      }
    ]
  },

  // 6. PASHMINA MARBLE

  {
    id: 'pashmina-marble',
    name: 'Pashmina Marble',
    shape: 'Pashmina',
    material: 'Silk Premium',
    price: 95000,
    description: 'Pashmina dengan motif marmer yang mewah, dipadukan dengan tekstur kain halus dan jatuh elegan.',
    occasions: ['Kerja', 'Formal'],
    traits: ['Ringan', 'Jatuh lembut'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 15,
        image: '/images/pashmina-marble-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 17,
        image: '/images/pashmina-marble-hitam.jpg'
      }
    ]
  },

  // 7. PASHMINA BOTANICAL

  {
    id: 'pashmina-botanical',
    name: 'Pashmina Botanical',
    shape: 'Pashmina',
    material: 'Voal Premium',
    price: 90000,
    description: 'Pashmina bermotif dedaunan dengan nuansa alami yang memberikan kesan klasik, segar, dan anggun.',
    occasions: ['Kuliah', 'Santai', 'Kerja'],
    traits: ['Mudah dibentuk', 'Ringan'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 25,
        image: '/images/pashmina-botanical-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 15,
        image: '/images/pashmina-botanical-hitam.jpg'
      }
    ]
  },

  // 8. PASHMINA MONOGRAM

  {
    id: 'pashmina-monogram',
    name: 'Pashmina Monogram',
    shape: 'Pashmina',
    material: 'Silk Premium',
    price: 110000,
    description: 'Pashmina dengan motif monogram eksklusif yang memberikan kesan premium, modern, dan berkelas.',
    occasions: ['Kerja', 'Formal'],
    traits: ['Jatuh lembut', 'Ringan'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 12,
        image: '/images/pashmina-monogram-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 20,
        image: '/images/pashmina-monogram-hitam.jpg'
      }
    ]
  },

  // 9. PASHMINA WATERCOLOR

  {
    id: 'pashmina-watercolor',
    name: 'Pashmina Watercolor',
    shape: 'Pashmina',
    material: 'Ceruty Premium',
    price: 85000,
    description: 'Pashmina dengan motif sapuan cat air yang lembut, feminin, dan elegan.',
    occasions: ['Kuliah', 'Santai', 'Formal'],
    traits: ['Ringan', 'Jatuh lembut'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 22,
        image: '/images/pashmina-watercolor-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 18,
        image: '/images/pashmina-watercolor-hitam.jpg'
      }
    ]
  },

  // ======================================
  // KOLEKSI SEGI EMPAT MOTIF
  // ======================================

  // 10. SEGI EMPAT FLORAL

  {
    id: 'segiempat-floral',
    name: 'Segi Empat Floral',
    shape: 'Segi empat',
    material: 'Voal Premium',
    price: 85000,
    description: 'Hijab segi empat dengan motif bunga yang lembut dan elegan, berbahan voal premium yang nyaman, ringan, dan mudah dibentuk. Cocok digunakan untuk aktivitas sehari-hari maupun acara formal.',
    occasions: ['Kuliah', 'Kerja', 'Santai', 'Formal'],
    traits: ['Mudah dibentuk', 'Ringan'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 20,
        image: '/images/segiempat-floral-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 18,
        image: '/images/segiempat-floral-hitam.jpg'
      }
    ]
  },

  // 11. SEGI EMPAT ABSTRACT

  {
    id: 'segiempat-abstract',
    name: 'Segi Empat Abstract',
    shape: 'Segi empat',
    material: 'Voal Premium',
    price: 90000,
    description: 'Hijab segi empat dengan motif abstrak modern yang memberikan kesan stylish, eksklusif, dan elegan. Memiliki tekstur kain yang lembut, nyaman, serta mudah dibentuk untuk berbagai aktivitas.',
    occasions: ['Kuliah', 'Kerja', 'Santai', 'Formal'],
    traits: ['Mudah dibentuk', 'Ringan'],

    variants: [
      {
        color: 'Sage',
        hex: '#a5b09a',
        stock: 25,
        image: '/images/segiempat-abstract-sage.jpg'
      },
      {
        color: 'Hitam',
        hex: '#252322',
        stock: 20,
        image: '/images/segiempat-abstract-hitam.jpg'
      }
    ]
  }

];