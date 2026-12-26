// Sample content for the two design review screens. Development only, never shown to a real visitor.
export const samplePlot = {
  code: 'P-101', area: 'Bhauwala', city: 'Dehradun', state: 'Uttarakhand',
  sizeLabel: '100 gaj', sqftLabel: '900 sq ft', pricePaise: 185_000_000, ratePaise: 1_850_000,
  frontFt: 30, depthFt: 30, frontM: 9.14, depthM: 9.14, roadFt: 20, roadM: 6.1, facing: 'east' as const,
  description: 'Colony ki andar wali gali mein samtal zameen. Bijli ka khamba 40 ft door. School aur bus stop paidal raaste par.',
  checkedOn: '12 Dec 2026',
  similar: [
    { code: 'P-104', area: 'Kalyanpur', size: '120 gaj', sizeShort: '120', price: 210_000_000, road: 20 },
    { code: 'P-098', area: 'Bhauwala', size: '150 gaj', sizeShort: '150', price: 262_500_000, road: 25 },
    { code: 'P-110', area: 'Dhaulas', size: '100 gaj', sizeShort: '100', price: 160_000_000, road: 18 },
  ],
}

export const sampleToday = {
  agent: 'Ravi',
  next: { time: '11:30', buyer: 'Meena Joshi', leadKind: 'own' as const, area: 'Bhauwala', plots: ['100', '150'], codes: 'P-101, P-098', inMinutes: 40 },
  later: [
    { time: '2:00', buyer: 'Arun Negi', area: 'Kalyanpur', plots: ['120'], status: 'awaiting' as const },
    { time: '4:30', buyer: 'Sunita Rawat', area: 'Dhaulas', plots: ['100', '100', '180'], status: 'confirmed' as const },
  ],
  followUps: [
    { name: 'Imran Khan', note: 'Kal phone karna tha', overdue: true },
    { name: 'Pooja Bisht', note: 'Aaj shaam 6 baje', overdue: false },
  ],
}
