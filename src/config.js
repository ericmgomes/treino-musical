export const CONFIG = {
  intervalOptions: [1000, 5000, 10000, 30000, 60000, 150000, 300000, 600000, 900000],
  intervalLabels: {
    1000: '1s',
    5000: '5s',
    10000: '10s',
    30000: '30s',
    60000: '1 min',
    150000: '2 min 30',
    300000: '5 min',
    600000: '10 min',
    900000: '15 min'
  },
  rows: 21,
  cols: 12,
  intervalMs: 60000,
  regionMin: 1,
  regionMax: 5,
  noteHeaders: ['C', 'G', 'D', 'A', 'E', 'B', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F'],
  rowGroups: [
    { id: '3', group: 'tríades (3 notas)', items: ['M', 'm', '°', 'aug'] },
    { id: '4', group: 'tétrades (4 notas)', items: ['M7', 'm7', 'm7b5'] },
    { id: '5', group: 'pentas (5 notas)', items: ['penta m', 'penta M'] },
    { id: '6', group: 'hexa', items: ['whole ton'] },
    { id: '7', group: '7 notas', items: ['lídio', 'jônio', 'mixolídio', 'dórico', 'eólio', 'frígio', 'lócrio', 'm harm', 'm melod', 'dom dim'] },
    { id: '12', group: '12 notas', items: ['cromática'] }
  ],
  noteVideos: {
    C: { seconds: 0 },
    G: { seconds: 80 },
    D: { seconds: 160 },
    A: { seconds: 240 },
    E: { seconds: 320 },
    B: { seconds: 400 },
    Gb: { seconds: 480 },
    Db: { seconds: 560 },
    Ab: { seconds: 640 },
    Eb: { seconds: 720 },
    Bb: { seconds: 800 },
    F: { seconds: 880 }
  },
  youtubeBaseUrl: 'https://www.youtube.com/watch?v=4y8xv8-wjpY'
}