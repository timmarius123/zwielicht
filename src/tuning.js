// Alle Stellschrauben fürs Spielgefühl. Einheiten: Meter, Sekunden. Beide Handys brauchen dieselben Werte.
export const VERSION = '0.4.0';
export const DT = 1 / 60;
export const T = {
  gravity: 26, fallMul: 1.2, cutMul: 2.3, maxFall: 16,
  run: 4.6, crawl: 2.1, carryRun: 3.9, pushRun: 2.6, swim: 3.0,
  groundAcc: 45, airAcc: 24,
  pushFree: 30, pushGrab: 40,          // Schubkraft ohne / mit Greifen (schwere Kiste braucht ca. 58)
  jump: 8.9, jumpCarry: 7.8, jumpBoost: 13.3, jumpSwim: 8.6,
  coyote: 7, buffer: 8,                // verzeihende Sprünge, in Frames
  mantleMin: 0.3, mantleMax: 1.05, mantleFrames: 17,
  pullFrames: 26, pullReach: 3.4, pullWide: 2.2,     // Partner hochziehen
  throwX: 6.5, throwY: 7.6,
  ropeG: 17, ropePump: 6.2, ropeMax: 1.48, ropeHang: .65, // ropeMax: Grenzwinkel (1,48 = 85°)
  ropeClimb: 1.7, ropeJump: 6.6,
  climb: 2.5, windUp: 5.2, glide: 2.4,          // Aufwind und Segeln danach
  respawn: 50,
};
