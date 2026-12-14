// Live Jazz Radio Streams
export interface Track {
  id: string;
  url: string;
  title: string;
  artist: string;
}

export const TRACKS: Track[] = [
  {
    id: "jazz-king",
    url: "https://jking.cdnstream1.com/b22139_128mp3",
    title: "Jazz King",
    artist: "Live Radio",
  },
  {
    id: "swiss-jazz",
    url: "https://livestreaming-node-4.srg-ssr.ch/srgssr/rsj/mp3/128",
    title: "Radio Swiss Jazz",
    artist: "Live Radio",
  },
  {
    id: "knkx",
    url: "https://knkx-live-a.edge.audiocdn.com/6285_256k",
    title: "KNKX Jazz",
    artist: "Live Radio",
  },
  {
    id: "tsf-jazz",
    url: "https://tsfjazz.ice.infomaniak.ch/tsfjazz-high.mp3",
    title: "TSF Jazz Paris",
    artist: "Live Radio",
  },
  {
    id: "groove-salad",
    url: "https://ice1.somafm.com/groovesalad-128-mp3",
    title: "SomaFM Groove Salad",
    artist: "Ambient / Downtempo",
  },
  {
    id: "sonic-universe",
    url: "https://ice2.somafm.com/sonicuniverse-128-mp3",
    title: "SomaFM Sonic Universe",
    artist: "Nu-Jazz / Avant-Garde",
  },
];
