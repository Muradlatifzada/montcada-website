/* =====================================================================
   DİVAR PANELLƏRİ MƏHSULLARI (rəng seçiminə görə göstərilir)
   Quruluş decking-products.js ilə eynidir.

   color  : teak | brown
   name   : məhsulun adı (şəklin üstündə görünür)
   image  : şəklin yolu
   params : sağdakı "Texniki göstəricilər" (material, dimensions, length, warranty)
            Dillərə görə fərqli dəyər: { az: "...", ru: "...", en: "..." }

   QEYD: məhsullar və göstəricilər NÜMUNƏDİR; şəkillər images/divar-panelleri/
   qovluğunda rənglərə uyğun hazırlanmış müvəqqəti şəkillərdir.
   WordPress-ə keçəndə bu məlumatlar admin paneldən gələcək.
   ===================================================================== */
window.MONTCADA_WALL_PRODUCTS = [
  {
    color: "teak",
    name: "Reyka panel Teak",
    image: "images/divar-panelleri/reyka-teak.jpg",
    params: {
      material: "WPC",
      dimensions: "2900 × 160 × 24 mm",
      length: "2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "teak",
    name: "Taxta görünüşlü panel Teak",
    image: "images/divar-panelleri/taxta-teak.jpg",
    params: {
      material: "WPC",
      dimensions: "2900 × 200 × 9 mm",
      length: "2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "brown",
    name: "Reyka panel Qəhvəyi",
    image: "images/divar-panelleri/reyka-brown.jpg",
    params: {
      material: "WPC",
      dimensions: "2900 × 160 × 24 mm",
      length: "2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  },
  {
    color: "brown",
    name: "Taxta görünüşlü panel Qəhvəyi",
    image: "images/divar-panelleri/taxta-brown.jpg",
    params: {
      material: "WPC",
      dimensions: "2900 × 200 × 9 mm",
      length: "2.9 m",
      warranty: { az: "10 ilədək", ru: "До 10 лет", en: "Up to 10 years" }
    }
  }
];
