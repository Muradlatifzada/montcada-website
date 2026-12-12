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

   QEYD: aşağıdakı məhsullar və göstəricilər NÜMUNƏDİR. Şəkillər images/decking/
   qovluğundadır və rənglərə uyğun hazırlanmış müvəqqəti şəkillərdir.
   Sonra WordPress-ə keçəndə bu məlumatlar bazadan gələcək.
   ===================================================================== */
window.MONTCADA_DECKING_PRODUCTS = [
  {
    color: "teak",
    name: "Classic Teak",
    image: "images/decking/classic-teak.jpg",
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
    image: "images/decking/elite-teak.jpg",
    params: {
      material: "WPC Co-extrusion",
      dimensions: "145 × 25 mm",
      length: "2.9 m / 4 m",
      warranty: { az: "15 ilədək", ru: "До 15 лет", en: "Up to 15 years" }
    }
  },
  {
    color: "brown",
    name: "Classic Qəhvəyi",
    image: "images/decking/classic-brown.jpg",
    params: {
      material: "WPC (Composite)",
      dimensions: "140 × 22 mm",
      length: "2.2 m / 2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "brown",
    name: "Elite Qəhvəyi",
    image: "images/decking/elite-brown.jpg",
    params: {
      material: "WPC Co-extrusion",
      dimensions: "145 × 25 mm",
      length: "2.9 m / 4 m",
      warranty: { az: "15 ilədək", ru: "До 15 лет", en: "Up to 15 years" }
    }
  },
  {
    color: "natural",
    name: "Classic Ağac natural",
    image: "images/decking/classic-natural.jpg",
    params: {
      material: "WPC (Composite)",
      dimensions: "140 × 22 mm",
      length: "2.2 m / 2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "natural",
    name: "Elite Ağac natural",
    image: "images/decking/elite-natural.jpg",
    params: {
      material: "WPC Co-extrusion",
      dimensions: "145 × 25 mm",
      length: "2.9 m / 4 m",
      warranty: { az: "15 ilədək", ru: "До 15 лет", en: "Up to 15 years" }
    }
  },
  {
    color: "chocolate",
    name: "Classic Şokolad",
    image: "images/decking/classic-chocolate.jpg",
    params: {
      material: "WPC (Composite)",
      dimensions: "140 × 22 mm",
      length: "2.2 m / 2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "chocolate",
    name: "Elite Şokolad",
    image: "images/decking/elite-chocolate.jpg",
    params: {
      material: "WPC Co-extrusion",
      dimensions: "145 × 25 mm",
      length: "2.9 m / 4 m",
      warranty: { az: "15 ilədək", ru: "До 15 лет", en: "Up to 15 years" }
    }
  }
];
