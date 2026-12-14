#pragma once
#include "ActionDungeon.h"
#include "CultivationRealms.h"
namespace skelly {
// First local cultivation trial only. All progress derives from simulation events;
// never trust a client-submitted realm, level or mastery. No combat bonuses yet.
inline CultivationState expeditionCultivation(const action::Dungeon& d) {
    CultivationState s{};
    if (!d.resonant()) return s;
    const auto& h=d.hero(0);
    const int fragments=int(bool(h.shards&1))+int(bool(h.shards&2))+int(bool(h.shards&4));
    const unsigned casts=std::min(h.artsCast, 100u);
    s.masteryNotes=static_cast<std::uint16_t>(casts*3u);
    s.relicsAttuned=static_cast<std::uint8_t>(fragments);
    cultivate_qi(s,fragments*700+int(casts)*60+(d.victory()?700:0));
    if(d.victory() && fragments==3) record_breakthrough_trial(s,0);
    attempt_breakthrough_realm(s);
    return s;
}
}
