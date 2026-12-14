#include "CultivationRealms.h"
#include <stdexcept>
#include <iostream>
#include <string>

int main() {
  using namespace skelly;
  int checks = 0;
  auto check = [&](bool cond) { if (!cond) throw std::runtime_error("check failed: "+std::to_string(checks+1)); ++checks; };

  CultivationState s{};
  check(s.realm == 0 && s.level == 1);
  check(std::string(realm_name(0)) == "Awakening");
  check(std::string(realm_name(6)) == "Eraforger");

  // Grinding Qi reaches Level 9 cap, but CANNOT break through without trial + mastery + relic.
  cultivate_qi(s, 50000);
  check(s.level == kLevelsPerRealm);
  check(!can_breakthrough_realm(s));
  check(!attempt_breakthrough_realm(s));

  // Complete Realm 0 trial, mastery, and relic attunement -> breakthrough to Bone Tempering (Realm 1).
  record_breakthrough_trial(s, 0);
  s.masteryNotes = static_cast<std::uint16_t>(mastery_required_for_breakthrough(0));
  s.relicsAttuned = static_cast<std::uint8_t>(relics_required_for_breakthrough(0));
  check(can_breakthrough_realm(s));
  check(attempt_breakthrough_realm(s));
  check(s.realm == 1 && s.level == 1 && s.spiritualQi == 0);

  auto b1 = compute_cultivation_bonuses(s);
  check(b1.unlockedRegionTier == 2);
  check(b1.bonusVitality > 0 && b1.waltzHarmonyPct == 112);

  // Advance through all 7 realms to test Reincarnation Cycle.
  for (std::uint8_t r = 1; r < kRealmCount - 1; ++r) {
    cultivate_qi(s, 100000);
    record_breakthrough_trial(s, r);
    s.masteryNotes = static_cast<std::uint16_t>(mastery_required_for_breakthrough(r));
    s.relicsAttuned = static_cast<std::uint8_t>(relics_required_for_breakthrough(r));
    check(attempt_breakthrough_realm(s));
  }
  check(s.realm == 6);
  cultivate_qi(s, 200000);
  record_breakthrough_trial(s, 6);
  check(!can_reincarnate(s));
  s.masteryNotes=static_cast<std::uint16_t>(mastery_required_for_breakthrough(6));
  s.relicsAttuned=static_cast<std::uint8_t>(relics_required_for_breakthrough(6));
  check(can_reincarnate(s));
  check(perform_reincarnation(s));
  check(s.reincarnations == 1 && s.realm == 0 && s.level == 1);

  auto bCycle = compute_cultivation_bonuses(s);
  check(bCycle.bonusVitality == 45 && bCycle.waltzHarmonyPct == 115);

  CultivationState huge{};cultivate_qi(huge,2147483647);check(huge.level==9 && huge.spiritualQi==qi_required_for_next_level(huge));
  record_breakthrough_trial(huge,2);check(huge.trialMask==0);
  huge.level=255;check(!cultivate_qi(huge,1));check(!can_breakthrough_realm(huge));
  std::cout << checks << " cultivation realm checks passed\n";
  return 0;
}
