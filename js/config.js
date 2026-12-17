/* SAVANE: ყველაფერი, რასაც გაყიდვების გუნდი ცვლის, ერთ ფაილშია. */
window.SAVANE_CONFIG = {
  /* კონტაქტი. ცარიელი ველი საიტზე არ ჩანს. */
  WHATSAPP_NUMBER: "",          // მხოლოდ ციფრები, მაგალითად 995555123456
  SALES_PHONE: "",              // მაგალითად +995 32 2 00 00 00
  SALES_EMAIL: "",

  /* სოციალური ქსელები: ჩასვით სრული მისამართი და ბოლოში იკონი ბმულად იქცევა. */
  INSTAGRAM_URL: "",            // https://www.instagram.com/...
  FACEBOOK_URL: "",             // https://www.facebook.com/...

  /* მისამართი, სადაც ფორმა მოთხოვნას გზავნის (JSON, POST).
     სანამ ცარიელია, საიტი ვიზიტორს პირდაპირ ეუბნება, რომ ეს დემოა. */
  ENQUIRY_ENDPOINT: "",

  /* სადემონსტრაციო ფასები: კვ.მ = BASE + სართული × PER_FLOOR + ხედის დანამატი */
  PRICE: { BASE: 1500, PER_FLOOR: 40, VIEW: { North: 60, West: 120 } },
  GEL_RATE: 2.7,                // სადემონსტრაციო კურსი

  /* გადახდის პირობები (სადემონსტრაციო) */
  PLAN: { MIN_DOWN: 20, MAX_DOWN: 70, MIN_MONTHS: 6, MAX_MONTHS: 30 },
  MORTGAGE: { RATE: 11, MIN_YEARS: 5, MAX_YEARS: 20 }
};
