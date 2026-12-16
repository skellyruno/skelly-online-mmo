// Portable authoritative combat experiment; not yet connected to Unreal or a network.
#include <cstdint>
#include <iostream>
#include <stdexcept>
#include <limits>
#include <array>
#include <algorithm>
namespace skelly {
using Tick = std::uint64_t;
struct Position { int x{}, y{}; }; // centimetres, bounded world coordinates
struct Actor {
    Position pos{};
    int hp{100}, mana{100}, xp{0};
    Tick ready{}, last_sequence{};
};
struct Ability { int damage, cost, range; Tick cooldown; };
constexpr std::array<Ability, 2> abilities{{{30, 15, 800, 20}, {55, 35, 450, 40}}};
enum class Result { ok, invalid, replay, dead, cooldown, mana, range };
class Encounter {
    Tick now_{};
    std::array<Actor, 2> players_{};
    Actor enemy_{{600, 0}, 100, 0};
public:
    const Actor& player(std::size_t id) const { return players_.at(id); }
    const Actor& enemy() const { return enemy_; }
    Tick tick() const { return now_; }
    void advance(Tick ticks) { now_ += std::min(ticks, std::numeric_limits<Tick>::max() - now_); }
    // Only server simulation may set positions. Network movement is not implemented.
    bool set_position(std::size_t id, Position p) {
        if (id >= players_.size() || p.x < -100000 || p.x > 100000 || p.y < -100000 || p.y > 100000) return false;
        players_[id].pos = p; return true;
    }
    // Caller must bind id to authenticated connection; no client-provided damage or time.
    Result cast(std::size_t id, Tick seq, std::size_t ability) {
        if (id >= players_.size() || ability >= abilities.size() || seq == 0) return Result::invalid;
        auto& p = players_[id];
        if (seq <= p.last_sequence) return Result::replay;
        p.last_sequence = seq;
        if (p.hp <= 0 || enemy_.hp <= 0) return Result::dead;
        const auto a = abilities[ability];
        if (now_ < p.ready || now_ > std::numeric_limits<Tick>::max() - a.cooldown) return Result::cooldown;
        if (p.mana < a.cost) return Result::mana;
        const auto dx = std::int64_t(p.pos.x) - enemy_.pos.x;
        const auto dy = std::int64_t(p.pos.y) - enemy_.pos.y;
        if (dx*dx + dy*dy > std::int64_t(a.range)*a.range) return Result::range;
        p.mana -= a.cost; p.ready = now_ + a.cooldown;
        enemy_.hp = std::max(0, enemy_.hp - a.damage);
        if (enemy_.hp == 0) p.xp += 50; // single encounter kill credit; party rewards deferred
        return Result::ok;
    }
};
}
#ifdef SKELLY_COMBAT_TEST
int main() {
    using namespace skelly;
    int checks = 0;
    auto check = [&](bool b) { ++checks; if (!b) throw std::runtime_error("check " + std::to_string(checks)); };
    Encounter e;
    check(e.cast(2, 1, 0) == Result::invalid);
    check(e.cast(0, 1, 2) == Result::invalid);
    check(e.cast(0, 0, 0) == Result::invalid);
    check(e.cast(0, 1, 1) == Result::range);
    check(e.player(0).mana == 100 && e.enemy().hp == 100);
    check(e.cast(0, 1, 0) == Result::replay);
    check(e.cast(0, 2, 0) == Result::ok);
    check(e.player(0).mana == 85 && e.enemy().hp == 70);
    check(e.cast(0, 3, 0) == Result::cooldown);
    check(e.cast(1, 1, 0) == Result::ok);
    check(e.enemy().hp == 40 && e.player(1).mana == 85);
    e.advance(19);
    check(e.cast(0, 4, 0) == Result::cooldown);
    e.advance(1);
    check(!e.set_position(0, {100001, 0}));
    check(e.set_position(0, {600, 0}));
    check(e.cast(0, 5, 1) == Result::ok);
    check(e.enemy().hp == 0 && e.player(0).xp == 50);
    check(e.cast(1, 2, 0) == Result::dead);
    check(e.player(0).xp == 50 && e.player(1).xp == 0);
    check(e.cast(0, 5, 1) == Result::replay);
    Encounter overflow;
    overflow.advance(std::numeric_limits<Tick>::max());
    overflow.advance(1);
    check(overflow.tick() == std::numeric_limits<Tick>::max());
    check(overflow.cast(0, 1, 0) == Result::cooldown);
    check(overflow.enemy().hp == 100 && overflow.player(0).mana == 100);
    std::cout << checks << " checks passed\n";
}
#endif
