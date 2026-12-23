/* Made-up brands, with the same artwork the demo uses. */
export const HERO_WEEK = [
  { id: 'cup', day: 'Mon', date: 5, title: 'Flat white hour', time: '8:00', art: 'tidal-cup', approved: true },
  { id: 'iced', day: 'Tue', date: 6, title: 'Iced season', time: '12:00', art: 'tidal-iced', caption: 'Twelve hours in cold water, then straight over ice. Iced season is open.' },
  { id: 'beans', day: 'Wed', date: 7, title: 'New beans', time: '9:00', art: 'tidal-beans', approved: true },
  { id: 'hours', day: 'Thu', date: 8, title: 'Late hours', time: '17:30', art: 'tidal-hours', caption: 'Fridays and Saturdays, we are staying up with you. Open until ten, all summer.' },
  { id: 'pastry', day: 'Fri', date: 9, title: 'Morning bake', time: '7:00', art: 'tidal-pastry', caption: 'Out of the oven at five. Gone by nine, most days.' },
];

export const VOICES = [
  {
    name: 'Tidal Coffee',
    art: 'tidal-cup',
    voice: 'Calm and short. Talk like a regular, never like an advert. No exclamation marks.',
    captions: ['Slow morning? Same. The flat whites are on.', 'One cup, no rush. The window seat is free until ten.', 'You bring the book. We will keep the coffee coming.'],
  },
  {
    name: 'Clay House',
    art: 'clay-vases',
    voice: 'Hands on and honest. Say what a thing is made of and how long it took.',
    captions: ['Three weeks, two firings, one very patient cat. The new vases are here.', 'Stoneware, dipped by hand. No two sit quite the same.', 'This glaze cracked on us eleven times. The twelfth one is on the shelf.'],
  },
  {
    name: 'Fern and Form',
    art: 'fern-leaves',
    voice: 'Kind, never pushy. Everybody can join. End with a small question.',
    captions: ['Ten minutes on the mat still counts. When was your last ten?', 'New to this? So was everybody in the Tuesday class. Coming along?', 'Breathe in, shoulders down. Better already, right?'],
  },
];

export const GRID = ['clay-sale', 'clay-bowls', 'clay-workshop', 'clay-vases', 'clay-glaze', 'clay-plates', 'clay-bowls', 'clay-vases', 'clay-glaze'];

export const artUrl = (name) => `/demo/${name}.svg`;
