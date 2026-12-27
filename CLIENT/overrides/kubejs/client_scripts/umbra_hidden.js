// Umbra's shut screen, lit console and charging plate, and its furniture turned over, hidden from JEI
JEIEvents.hideItems(event => {
  ['screen_shut', 'console_switch', 'charging_plate',
    'perch_over', 'perch_lying', 'table_over', 'table_lying', 'table_lying_2', 'table_lying_3', 'table_lying_4', 'table_lying_5', 'table_lying_6', 'vessel_over', 'vessel_lying', 'console_over', 'console_lying', 'console_side',
    'console_side_2', 'console_side_3',
    'cradle_low_over', 'cradle_low_lying', 'cradle_low_side', 'cradle_high_over', 'cradle_high_lying', 'cradle_high_side'
  ].forEach(piece => event.hide(`abza_umbra:${piece}`))
})
