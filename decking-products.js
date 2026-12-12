/* =====================================================================
   DECKING MƏHSULLARI (rəng seçiminə görə göstərilir)

   Yeni məhsul əlavə etmək üçün aşağıdakı { ... } blokunu kopyala,
   vergüllə ayır və öz məlumatlarını yaz.

   color  : teak | brown | natural | chocolate   (hansı rəng düyməsində çıxsın)
   name   : məhsulun adı (şəklin üstündə görünür)
   image  : şəklin yolu, məsələn "images/decking/classic-teak.jpg"
   params : sağdakı "Texniki göstəricilər" cədvəli
            material, dimensions, length, warranty — adları translations.js-dən
            gəlir. Dəyər hər dildə eynidirsə sadə yaz: "WPC (Composite)"
            Dillərə görə fərqlidirsə: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }

   QEYD: aşağıdakılar NÜMUNƏDİR (şəkillər müvəqqətidir) — öz məhsullarınla əvəz et.
   Sonra WordPress-ə keçəndə bu məlumatlar bazadan gələcək.
   ===================================================================== */
window.MONTCADA_DECKING_PRODUCTS = [
  {
    color: "teak",
    name: "Classic Teak",
    image: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=85",
    params: {
      material: "WPC (Composite)",
      dimensions: "140 × 22 mm",
      length: "2.2 m / 2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "teak",
    name: "Elite Teak",
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85",
    params: {
      material: "WPC Co-extrusion",
      dimensions: "145 × 25 mm",
      length: "2.9 m / 4 m",
      warranty: { az: "15 ilədək", ru: "До 15 лет", en: "Up to 15 years" }
    }
  },
  {
    color: "brown",
    name: "Natural Qəhvəyi",
    image: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=900&q=85",
    params: {
      material: "WPC (Composite)",
      dimensions: "140 × 23 mm",
      length: "2.2 m / 2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "natural",
    name: "Natural Wood",
    image: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=900&q=85",
    params: {
      material: "WPC (Composite)",
      dimensions: "140 × 22 mm",
      length: "2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "chocolate",
    name: "Elite Şokolad",
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85",
    params: {
      material: "WPC Co-extrusion",
      dimensions: "145 × 25 mm",
      length: "4 m",
      warranty: { az: "15 ilədək", ru: "До 15 лет", en: "Up to 15 years" }
    }
  }
];
