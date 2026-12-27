// The five races, in a loop: each beats the next one, and the last beats the first.
// Every other pairing is even. icon is SVG path data in a 24 x 24 box.
export const RACES = {
  knight: { name: 'Knight', beats: 'archer', text: 'Arrows glance off steel.', color: '#a9bccb',
    icon: 'M12 1.500c5 0 7.500 3 7.500 7.500v9L12 22.500 4.500 18V9c0-4.500 2.500-7.500 7.500-7.500zM6.500 10v2.200h4.300v7.300h2.400v-7.300h4.300V10z' },
  archer: { name: 'Archer', beats: 'wizard', text: 'An arrow is faster than a spell.', color: '#86c86a',
    icon: 'M6 1.500C15 4 20 8 20 12S15 20 6 22.500l-.6-2C12.500 18.200 17.800 15 17.800 12S12.500 5.800 5.400 3.500zM1 11h14.500l-2-2.500 1.300-1.300L20.500 12l-5.700 4.800-1.300-1.300 2-2.500H1z' },
  wizard: { name: 'Wizard', beats: 'orc', text: 'Muscle is no shield from magic.', color: '#8fa4ff',
    icon: 'M14.500 1.500L18.500 15C21 15.300 23 16.200 23 17.500 23 20 18 21.500 12 21.500S1 20 1 17.500C1 16.200 3 15.300 5.500 15L10 5.500zM12.500 8l-.9 2.100-2.100.9 2.100.9.9 2.100.9-2.100 2.100-.9-2.100-.9z' },
  orc: { name: 'Orc', beats: 'succubus', text: 'Too stubborn to be charmed.', color: '#d9a04a',
    icon: 'M10.800 1h2.400v22h-2.400zM14.500 3.500C19 1.500 22.500 4.500 22.500 9s-3.500 7.500-8 5.500zM9.500 3.500C5 1.500 1.500 4.500 1.500 9s3.500 7.500 8 5.500z' },
  succubus: { name: 'Succubus', beats: 'knight', text: 'No armor covers the heart.', color: '#f07a9c',
    icon: 'M12 22C5.500 17 3 13.800 3 10.200 3 7.600 3.800 5.500 3.500 1.500 6 2.200 7.300 3.800 7.800 5.500 9.600 5.500 11 6.400 12 8c1-1.600 2.400-2.500 4.200-2.500.5-1.700 1.800-3.300 4.300-4-.3 4 .5 6.100.5 8.700C21 13.800 18.500 17 12 22z' },
};
export const STRONG = 1.25;
export const WEAK = 0.8;
