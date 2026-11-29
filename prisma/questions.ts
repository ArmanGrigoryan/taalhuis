// Placement test questions, written in the language that is tested. Two questions per CEFR level, ordered A1 -> C2.
type Q = [level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2", prompt: string, options: [string, string, string], correct: number];

export const questions: Record<"en" | "nl" | "fr", Q[]> = {
  en: [
    ["A1", "She ___ a teacher.", ["is", "are", "am"], 0],
    ["A1", "I ___ coffee every morning.", ["drink", "drinks", "drinking"], 0],
    ["A2", "Yesterday we ___ to the cinema.", ["went", "go", "goes"], 0],
    ["A2", "There isn't ___ milk left.", ["any", "some", "a"], 0],
    ["B1", "If it rains tomorrow, we ___ at home.", ["will stay", "stay", "would stay"], 0],
    ["B1", "I have lived here ___ 2015.", ["since", "for", "during"], 0],
    ["B2", "By the time we arrived, the film ___.", ["had already started", "already started", "has already started"], 0],
    ["B2", "He suggested ___ a taxi.", ["taking", "to take", "take"], 0],
    ["C1", "Had I known about the delay, I ___ earlier.", ["would have left", "will leave", "had left"], 0],
    ["C1", "The proposal, ___ merits are obvious, was rejected.", ["whose", "which", "that"], 0],
    ["C2", "Not only ___ the exam, but she also won a prize.", ["did she pass", "she passed", "she did pass"], 0],
    ["C2", "The committee remained ___ to the pleas of the villagers.", ["impervious", "impermeable", "immune"], 0],
  ],
  nl: [
    ["A1", "Ik ___ in Gent.", ["woon", "woont", "wonen"], 0],
    ["A1", "Zij ___ twee kinderen.", ["heeft", "heb", "hebben"], 0],
    ["A2", "Gisteren ___ wij naar de markt.", ["gingen", "gaan", "gegaan"], 0],
    ["A2", "Dit is het huis ___ ik woon.", ["waar", "wie", "wat"], 0],
    ["B1", "Als het morgen regent, ___ we thuis.", ["blijven", "bleven", "gebleven"], 0],
    ["B1", "Ik wacht ___ een uur op de trein.", ["al", "ook", "toch"], 0],
    ["B2", "Nadat hij ___ was, ging hij naar bed.", ["gedoucht", "douchte", "douchen"], 0],
    ["B2", "Het meisje ___ fiets gestolen werd, deed aangifte.", ["wier", "wiens", "wie"], 0],
    ["C1", "Hadden we dat geweten, dan ___ we eerder vertrokken.", ["waren", "zijn", "zouden"], 0],
    ["C1", "Hij liet zich niet ___ door hun bezwaren.", ["weerhouden", "weerlegd", "weergeven"], 0],
    ["C2", "Zijn betoog was ___ van elke grond.", ["verstoken", "vergeten", "verzwegen"], 0],
    ["C2", "De minister weigerde ___ te geven aan de eisen.", ["gehoor", "gehoord", "luisteren"], 0],
  ],
  fr: [
    ["A1", "Je ___ étudiant.", ["suis", "es", "êtes"], 0],
    ["A1", "Nous ___ du café.", ["buvons", "boivent", "bois"], 0],
    ["A2", "Hier, elle ___ au marché.", ["est allée", "a allé", "va"], 0],
    ["A2", "Il n'y a pas ___ lait.", ["de", "du", "des"], 0],
    ["B1", "S'il pleut demain, nous ___ à la maison.", ["resterons", "resterions", "restons"], 0],
    ["B1", "J'habite ici ___ 2015.", ["depuis", "pendant", "il y a"], 0],
    ["B2", "Quand nous sommes arrivés, le film ___.", ["avait déjà commencé", "a déjà commencé", "commençait déjà"], 0],
    ["B2", "Il faut que tu ___ ton travail.", ["finisses", "finis", "finir"], 0],
    ["C1", "Si j'avais su, je ___ plus tôt.", ["serais parti", "suis parti", "partirais"], 0],
    ["C1", "Le projet, ___ les mérites sont évidents, a été rejeté.", ["dont", "que", "lequel"], 0],
    ["C2", "À peine ___-il arrivé qu'il dut repartir.", ["fut", "est", "était"], 0],
    ["C2", "Bien qu'il ___ tard, nous avons continué.", ["fût", "était", "serait"], 0],
  ],
};

/** The correct option is stored at a different position per question so the test is not "always the first answer". */
export function shuffled(q: Q, i: number): { level: Q[0]; prompt: string; options: string[]; correct: number } {
  const shift = (i * 2 + 1) % 3; // 1, 0, 2, 1, 0, 2 ...
  const opts = q[2];
  const options = opts.map((_, k) => opts[(k + shift) % 3]);
  return { level: q[0], prompt: q[1], options, correct: options.indexOf(opts[q[3]]) };
}
