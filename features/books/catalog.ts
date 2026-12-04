export type Format = "Paperback" | "Ebook" | "Audiobook";
export type Book = {
  id: string;
  title: string;
  author: string;
  isbn: string;
  genre: string;
  tags: string[];
  collections?: string[];
  description: string;
  pages: number;
  color: string;
  year: number;
};
export const genres = [
  "Literary fiction",
  "Science fiction",
  "Fantasy",
  "Mystery",
  "Memoir",
  "Nonfiction",
  "Romance",
];
export const discoveryCategories = [
  ...genres,
  "African fiction",
  "African authors",
];
export const catalog: Book[] = [
  {
    id: "hail-mary",
    title: "Project Hail Mary",
    author: "Andy Weir",
    isbn: "9780593135204",
    genre: "Science fiction",
    tags: ["hopeful", "science", "adventure", "fast-paced", "friendship"],
    description:
      "A lone astronaut wakes up far from home with no memory of his mission. An ingenious, surprisingly heartfelt story about science, survival, and an unlikely friendship.",
    pages: 496,
    color: "#aa4c2e",
    year: 2021,
  },
  {
    id: "tomorrow",
    title: "Tomorrow, and Tomorrow, and Tomorrow",
    author: "Gabrielle Zevin",
    isbn: "9780593321201",
    genre: "Literary fiction",
    tags: ["friendship", "creative", "emotional", "character-driven"],
    description:
      "Two childhood friends reunite to build video games. Their collaboration becomes a story of creative ambition, love, and the complicated work of understanding another person.",
    pages: 416,
    color: "#268caa",
    year: 2022,
  },
  {
    id: "midnight-library",
    title: "The Midnight Library",
    author: "Matt Haig",
    isbn: "9780525559474",
    genre: "Literary fiction",
    tags: ["hopeful", "reflective", "philosophical", "emotional"],
    description:
      "Between life and death, a library offers Nora Seed a chance to explore the lives she might have lived. Reflective and accessible, with themes of regret and possibility.",
    pages: 304,
    color: "#182b56",
    year: 2020,
  },
  {
    id: "educated",
    title: "Educated",
    author: "Tara Westover",
    isbn: "9780399590504",
    genre: "Memoir",
    tags: ["resilience", "reflective", "emotional", "true-story"],
    description:
      "Raised in an isolated family in Idaho, Tara Westover pursues an education that changes how she understands her family and herself.",
    pages: 352,
    color: "#c49369",
    year: 2018,
  },
  {
    id: "circe",
    title: "Circe",
    author: "Madeline Miller",
    isbn: "9780316556347",
    genre: "Fantasy",
    tags: ["mythology", "character-driven", "lyrical", "resilience"],
    description:
      "The exiled daughter of a sun god discovers her power through witchcraft. Greek mythology retold as an intimate story of independence and transformation.",
    pages: 400,
    color: "#bb742f",
    year: 2018,
  },
  {
    id: "remarkably-bright",
    title: "Remarkably Bright Creatures",
    author: "Shelby Van Pelt",
    isbn: "9780063204157",
    genre: "Literary fiction",
    tags: ["hopeful", "friendship", "character-driven", "cozy"],
    description:
      "A widow working at an aquarium forms a connection with a perceptive giant Pacific octopus. A warm story about grief, community, and unexpected connections.",
    pages: 368,
    color: "#2486a1",
    year: 2022,
  },
  {
    id: "piranesi",
    title: "Piranesi",
    author: "Susanna Clarke",
    isbn: "9781635575637",
    genre: "Fantasy",
    tags: ["atmospheric", "mystery", "reflective", "lyrical"],
    description:
      "Piranesi lives in a vast house of statues, tides, and seemingly endless halls. A short, strange novel about wonder, memory, and the stories we trust.",
    pages: 272,
    color: "#bfa970",
    year: 2020,
  },
  {
    id: "silent-patient",
    title: "The Silent Patient",
    author: "Alex Michaelides",
    isbn: "9781250301697",
    genre: "Mystery",
    tags: ["dark", "twisty", "fast-paced", "psychological"],
    description:
      "A woman stops speaking after a violent crime. A psychotherapist becomes determined to unravel her silence in this psychological mystery.",
    pages: 336,
    color: "#d9cbb2",
    year: 2019,
  },
  {
    id: "atomic-habits",
    title: "Atomic Habits",
    author: "James Clear",
    isbn: "9780735211292",
    genre: "Nonfiction",
    tags: ["practical", "psychology", "growth", "science"],
    description:
      "An approachable framework for building useful habits by changing small systems and everyday environments.",
    pages: 320,
    color: "#dbd2b8",
    year: 2018,
  },
  {
    id: "song-achilles",
    title: "The Song of Achilles",
    author: "Madeline Miller",
    isbn: "9780062060624",
    genre: "Romance",
    tags: ["mythology", "lyrical", "emotional", "character-driven"],
    description:
      "The relationship between Patroclus and Achilles unfolds against the world of Greek myth and the gathering tragedy of the Trojan War.",
    pages: 416,
    color: "#498f91",
    year: 2011,
  },
  {
    id: "martian",
    title: "The Martian",
    author: "Andy Weir",
    isbn: "9780553418026",
    genre: "Science fiction",
    tags: ["science", "adventure", "fast-paced", "hopeful"],
    description:
      "An astronaut stranded on Mars uses engineering, ingenuity, and a stubborn sense of humor to survive.",
    pages: 384,
    color: "#c96733",
    year: 2014,
  },
  {
    id: "braiding",
    title: "Braiding Sweetgrass",
    author: "Robin Wall Kimmerer",
    isbn: "9781571313560",
    genre: "Nonfiction",
    tags: ["nature", "reflective", "lyrical", "science"],
    description:
      "A botanist and member of the Citizen Potawatomi Nation explores relationships between people, plants, scientific knowledge, and Indigenous teachings.",
    pages: 408,
    color: "#657663",
    year: 2013,
  },
  {
    id: "legends-lattes",
    title: "Legends & Lattes",
    author: "Travis Baldree",
    isbn: "9781250886088",
    genre: "Fantasy",
    tags: ["cozy", "hopeful", "friendship", "gentle"],
    description:
      "An orc retires from adventuring to open a coffee shop, finding friendship and a new kind of purpose along the way.",
    pages: 304,
    color: "#8c5d52",
    year: 2022,
  },
  {
    id: "crying-hmart",
    title: "Crying in H Mart",
    author: "Michelle Zauner",
    isbn: "9780525657743",
    genre: "Memoir",
    tags: ["emotional", "reflective", "food", "true-story"],
    description:
      "A memoir of grief, Korean American identity, music, and the food that connects a daughter to her mother.",
    pages: 256,
    color: "#d5c5a1",
    year: 2021,
  },
  {
    id: "thursday",
    title: "The Thursday Murder Club",
    author: "Richard Osman",
    isbn: "9781984880987",
    genre: "Mystery",
    tags: ["cozy", "friendship", "twisty", "humorous"],
    description:
      "Four residents of a retirement village turn their weekly unsolved-crime discussions toward a real murder close to home.",
    pages: 368,
    color: "#ba513c",
    year: 2020,
  },
  {
    id: "book-lovers",
    title: "Book Lovers",
    author: "Emily Henry",
    isbn: "9780593334836",
    genre: "Romance",
    tags: ["humorous", "emotional", "character-driven", "hopeful"],
    description:
      "A literary agent on a small-town vacation keeps crossing paths with a book editor in a romance about ambition, family, and being understood.",
    pages: 400,
    color: "#439daa",
    year: 2022,
  },
  {
    id: "things-fall-apart",
    title: "Things Fall Apart",
    author: "Chinua Achebe",
    isbn: "9780385474542",
    genre: "Literary fiction",
    tags: ["family", "community", "historical", "reflective"],
    collections: ["African authors", "African fiction"],
    description:
      "Okonkwo’s life in an Igbo community is unsettled by personal tragedy and British colonial expansion. A foundational novel of modern African literature.",
    pages: 209,
    year: 1958,
    color: "#c17538",
  },
  {
    id: "americanah",
    title: "Americanah",
    author: "Chimamanda Ngozi Adichie",
    isbn: "9780307455925",
    genre: "Literary fiction",
    tags: ["identity", "love", "emotional", "character-driven"],
    collections: ["African authors", "African fiction"],
    description:
      "Ifemelu and Obinze leave Nigeria on different paths. Their lives cross again in a story of love, migration, race, and belonging.",
    pages: 608,
    year: 2013,
    color: "#c49142",
  },
  {
    id: "homegoing",
    title: "Homegoing",
    author: "Yaa Gyasi",
    isbn: "9781101971062",
    genre: "Literary fiction",
    tags: ["family", "historical", "emotional", "lyrical"],
    collections: ["African authors", "African fiction"],
    description:
      "The descendants of two half-sisters in eighteenth-century Ghana live through generations of change in Ghana and the United States.",
    pages: 320,
    year: 2016,
    color: "#bc5a38",
  },
  {
    id: "half-yellow-sun",
    title: "Half of a Yellow Sun",
    author: "Chimamanda Ngozi Adichie",
    isbn: "9781400095209",
    genre: "Literary fiction",
    tags: ["historical", "emotional", "character-driven", "love"],
    collections: ["African authors", "African fiction"],
    description:
      "The lives of three people become intertwined during the Nigerian Civil War, in a novel of love, class, loyalty, and loss.",
    pages: 560,
    year: 2006,
    color: "#c4a14b",
  },
  {
    id: "born-a-crime",
    title: "Born a Crime",
    author: "Trevor Noah",
    isbn: "9780399588198",
    genre: "Memoir",
    tags: ["humorous", "resilience", "true-story", "family"],
    collections: ["African authors"],
    description:
      "Trevor Noah recalls growing up in South Africa during apartheid and its aftermath, and the determined mother who shaped his life.",
    pages: 304,
    year: 2016,
    color: "#719cb4",
  },
];
export const findBook = (id: string) => catalog.find((b) => b.id === id);
