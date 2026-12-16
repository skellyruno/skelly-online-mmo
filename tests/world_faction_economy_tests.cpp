#include "WorldFactionEconomy.h"
#include <stdexcept>
#include <iostream>
#include <string>

int main() {
  using namespace skelly;
  int checks = 0;
  auto check = [&](bool cond) { if (!cond) throw std::runtime_error("check failed: "+std::to_string(checks+1)); ++checks; };

  WorldEconomyState econ{};
  int timber = 10, stone = 10, echo = 6;

  // Dynamic market prices rise when scarce and drop when abundant
  int scarcePrice = compute_market_price(6, 0);
  int normalPrice = compute_market_price(6, 50);
  int glutPrice = compute_market_price(6, 200);
  check(scarcePrice > normalPrice && normalPrice > glutPrice);

  check(normalPrice==6);check(compute_market_price(2147483647,0)==20);check(compute_market_price(-1,-1)>=1);
  econ.standing[1]=100;check(!construct_settlement_structure(econ, SettlementStructure::ArtisanWorkshop, timber, stone, echo));econ.standing[1]=0;
  // Build Central Beacon (0 standing required)
  check(construct_settlement_structure(econ, SettlementStructure::CentralBeacon, timber, stone, echo));
  check(timber == 8 && stone == 8 && echo == 4);
  check(built_structure_count(econ) == 1);
  check(econ.standing[static_cast<std::size_t>(FactionId::KeepersOfTheCycle)] == 20);

  // Cannot rebuild same structure
  check(!construct_settlement_structure(econ, SettlementStructure::CentralBeacon, timber, stone, echo));

  // Artisan Workshop requires 10 standing with ResonanceArtisans
  check(!construct_settlement_structure(econ, SettlementStructure::ArtisanWorkshop, timber, stone, echo));
  econ.standing[static_cast<std::size_t>(FactionId::ResonanceArtisans)] = 10;
  check(construct_settlement_structure(econ, SettlementStructure::ArtisanWorkshop, timber, stone, echo));
  check(built_structure_count(econ) == 2 && econ.guildTreasuryMarks == 30);

  std::cout << checks << " world faction economy checks passed\n";
  return 0;
}
