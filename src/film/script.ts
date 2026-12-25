import type { ExpeditionStop, Key, NarrationLine } from "../../packages/cinema";

export type Locale = "id" | "en";
type Text = Record<Locale, string>;

/** Shot list in seconds. Neighbours overlap by DISSOLVE. */
export const DISSOLVE = 1.3;
export const SHOTS = {
  nebula: { from: 0, duration: 11.6 },
  galaxy: { from: 10.3, duration: 10 },
  earth: { from: 19, duration: 14 },
  field: { from: 31.7, duration: 12.4 },
  globe: { from: 42.8, duration: 13.4 },
  siege: { from: 54.9, duration: 10.4 },
  vault: { from: 64, duration: 13.8 },
  sprout: { from: 76.5, duration: 12.2 },
  stars: { from: 87.4, duration: 22.6 },
} as const;
export const FILM_SECONDS = 110;

const line = (from: number, to: number, id: string, en: string) => ({ from, to, id, en });

const NARRATION = [
  line(1.6, 5.7, "Dahulu kala, bintang-bintang tua mati", "Long ago, old stars died"),
  line(5.9, 10.4, "dan menebarkan abunya ke kegelapan.", "and scattered their ashes into the dark."),
  line(11.9, 15.5, "Miliaran tahun lamanya, abu itu hanyut", "For billions of years, those ashes drifted"),
  line(15.7, 19.5, "di antara ratusan miliar matahari.", "among hundreds of billions of suns."),
  line(28.0, 32.4, "Hingga di satu dunia kecil, abu itu belajar tumbuh.", "Until, on one small world, they learned to grow."),
  line(33.6, 37.5, "Seorang ahli botani, Nikolai\u00a0Vavilov, menyimpan satu mimpi:", "A botanist, Nikolai\u00a0Vavilov, carried one dream:"),
  line(37.8, 42.9, "tak ada lagi manusia yang mati kelaparan.", "that no one should ever die of hunger again."),
  line(44.4, 48.6, "Ia menjelajahi 64 negara", "He travelled to 64 countries"),
  line(48.9, 55.0, "dan membangun bank benih terbesar di dunia: 250.000 sampel.", "and built the largest seed bank in the world: 250,000 samples."),
  line(56.6, 59.6, "Leningrad, 1941.", "Leningrad, 1941."),
  line(59.9, 64.2, "Kota itu dikepung selama 872 hari.", "The city was besieged for 872 days."),
  line(65.8, 70.8, "Para penjaga benih kelaparan, dikelilingi beras dan kacang yang mereka lindungi.", "The keepers of the seeds starved, surrounded by the rice and nuts they protected."),
  line(71.2, 76.8, "Mereka memilih mati, daripada memakan masa depan.", "They chose to die rather than eat the future."),
  line(79.4, 83.1, "Benih-benih itu selamat.", "The seeds survived."),
  line(83.4, 87.6, "Dan musim semi selalu kembali.", "And spring always returns."),
  line(89.4, 93.3, "Setiap butir yang kita makan adalah abu bintang", "Every grain we eat is the ash of a star"),
  line(93.5, 97.6, "yang pernah dijaga seseorang, untuk kita.", "that someone once kept safe, for us."),
];

export const narration = (locale: Locale): NarrationLine[] =>
  NARRATION.map((l) => ({ from: l.from, to: l.to, text: l[locale] }));

export const TITLE: Record<Locale, string[]> = {
  id: ["BENIH", "BINTANG"],
  en: ["SEEDS", "OF STARS"],
};
export const DEDICATION: Text = {
  id: "Untuk Nikolai Vavilov (1887–1943) dan para penjaga benih Leningrad.",
  en: "For Nikolai Vavilov (1887–1943) and the seed keepers of Leningrad.",
};

const src = (shot: keyof typeof SHOTS, id: string, en: string) => ({ shot, id, en });
export const SOURCE_LINES = [
  src("nebula", "Asal unsur: Chandra X-ray Center, NASA. Visualisasi artistik.", "Origin of elements: Chandra X-ray Center, NASA. Artist's view."),
  src("galaxy", "Visualisasi artistik galaksi spiral.", "Artist's view of a spiral galaxy."),
  src("earth", "Citra Bumi: NASA Blue Marble.", "Earth imagery: NASA Blue Marble."),
  src("field", "Science History Institute (2022). Ilustrasi.", "Science History Institute (2022). Illustration."),
  src("globe", "Science History Institute; Wikipedia; Encyclopedia.com. Citra: NASA.", "Science History Institute; Wikipedia; Encyclopedia.com. Imagery: NASA."),
  src("siege", "Science History Institute (2022). Ilustrasi.", "Science History Institute (2022). Illustration."),
  src("vault", "Science History Institute (2022); S. Parkin (2024). Ilustrasi.", "Science History Institute (2022); S. Parkin (2024). Illustration."),
  src("sprout", "Dawn: koleksi selamat hampir seluruhnya. Ilustrasi.", "Dawn: collection almost completely preserved. Illustration."),
];

export const CREDITS: Record<Locale, { heading: string; entries: { title: string; detail: string }[] }> = {
  id: {
    heading: "Sumber",
    entries: [
      { title: "Science History Institute", detail: "S. Kean, The Tragedy of the World's First Seed Bank (2022)" },
      { title: "Simon Parkin", detail: "The Forbidden Garden of Leningrad (2024)" },
      { title: "Peter Pringle", detail: "The Murder of Nikolai Vavilov (2008)" },
      { title: "Chandra X-ray Center", detail: "Asal-usul unsur kimia" },
      { title: "NASA Visible Earth", detail: "Blue Marble" },
      { title: "Dibuat dengan CosmosMotion", detail: "Animasi dan musik orisinal, sepenuhnya dari kode" },
    ],
  },
  en: {
    heading: "Sources",
    entries: [
      { title: "Science History Institute", detail: "S. Kean, The Tragedy of the World's First Seed Bank (2022)" },
      { title: "Simon Parkin", detail: "The Forbidden Garden of Leningrad (2024)" },
      { title: "Peter Pringle", detail: "The Murder of Nikolai Vavilov (2008)" },
      { title: "Chandra X-ray Center", detail: "Origin of the chemical elements" },
      { title: "NASA Visible Earth", detail: "Blue Marble" },
      { title: "Made with CosmosMotion", detail: "Original animation and score, entirely from code" },
    ],
  },
};

const stop = (id: string, en: string, year: string, lon: number, lat: number, at: number, side?: "left" | "right") => ({
  id, en, year, lon, lat, at, side,
});
const STOPS = [
  stop("Afganistan", "Afghanistan", "1924", 67, 34, 3.1),
  stop("Etiopia", "Ethiopia", "1926–27", 39, 9, 4.0),
  stop("Jepang", "Japan", "1929", 138, 36, 6.2),
  stop("Meksiko", "Mexico", "1930", 258, 23, 9.6, "left"),
  stop("Andes", "Andes", "1932–33", 285, -12, 11.0),
];
export const expeditionStops = (locale: Locale): ExpeditionStop[] =>
  STOPS.map((s) => ({ name: s[locale], year: s.year, lon: s.lon, lat: s.lat, at: s.at, side: s.side }));
export const EXPEDITION_CAMERA: readonly Key[] = [[-0.5, 32], [3.6, 62], [6.6, 128], [10.2, 246], [13.6, 274]];
