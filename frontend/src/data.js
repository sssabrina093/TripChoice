
export const places = [
  { id: 'park', name: 'Hong Kong Park', district: 'Central and Western', category: 'Parks', description: 'Find a quiet corner, in the heart of the city.', image: 'https://media-cdn.holidaycheck.com/c_fill%2Cf_auto%2Cg_auto%2Ch_1152%2Cq_auto%2Cw_2048/articles/Hong-Kong-Park-Central-Hong-Kong-China-154376017', photoSource: 'https://www.holidaycheck.de/magazin/urlaubstipps/schoenste-stadtparks', credit: 'HolidayCheck' },
  { id: 'museum', name: 'Hong Kong Museum of Art', district: 'Yau Tsim Mong', category: 'Museums', description: 'Explore a different side of Hong Kong, through art and harbour views.', image: 'https://www.salonemilano.it/sites/default/files/styles/libero/public/2024-11-12/salonemilano-Hong-Kong-Museum-of-Art-%28HKMoA%29.jpg.webp?itok=JnydPThe', photoSource: 'https://www.salonemilano.it/en/articles/discovering-architecture-hong-kong', credit: 'Salone del Mobile' },
  { id: 'avenue', name: 'Avenue of Stars', district: 'Yau Tsim Mong', category: 'Attractions', description: 'Walk along Victoria Harbour, as dusk settles over the skyline.', image: 'https://uc.udn.com.tw/photo/2022/07/25/0/18140140.jpg', photoSource: 'https://opinion.udn.com/opinion/story/12817/6486776', credit: 'United Daily News' },
];
export const initialState = {
  saved: ['park', 'museum', 'avenue'], notes: { museum: 'Rainy-day option' },
  days: [[{ id: 'museum', time: '10:00', transport: 'Walking' }, { id: 'avenue', time: '11:45', transport: 'Public transit' }], []],
  budget: 2000,
  expenses: [{ id: 'stay', name: 'Accommodation', planned: 1000, actual: 950 }, { id: 'food', name: 'Dining', planned: 400, actual: 350 }, { id: 'transport', name: 'Transport', planned: 200, actual: 150 }],
};
