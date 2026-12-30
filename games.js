// Games on the launcher, in tile order. One entry per game folder:
//   id           folder name, NN-skill (e.g. '01-times-table')
//   title        name on the tile
//   emoji        big picture on the tile
//   description  a few words under the title
//
// template/ is deliberately not listed.

export const games = [
  { id: '01-times-table', title: 'Zoe Multiplies', emoji: '✖️', description: 'Multiply fast!' },
  { id: '02-spelling', title: 'Zoe Spells', emoji: '🪄', description: 'Zap the right spelling!' },
  { id: '03-writing', title: 'Zoe Writes', emoji: '✏️', description: 'Write the missing word!' },
  { id: '04-division', title: 'Zoe Divides', emoji: '➗', description: 'Divide fast!' },
  { id: '05-bank', title: "Zoe's Bank", emoji: '🏦', description: 'See and spend your money!' },
];
