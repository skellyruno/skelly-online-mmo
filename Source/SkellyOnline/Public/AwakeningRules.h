#pragma once
#include <array>
#include <algorithm>
#include <cstdint>
#include <cstdlib>
namespace skelly::slice {
// Portable deterministic vertical-slice rules. One instance per private encounter.
// The transport must authenticate actor IDs; no client-supplied time or damage.
struct Point { int x{}, y{}; };
inline int distance(Point a, Point b) { return std::abs(a.x-b.x)+std::abs(a.y-b.y); }
inline constexpr Point keeper{1,1}, chapel{10,5};
inline constexpr std::array<Point,3> shards{{{3,1},{5,3},{7,5}}};
enum class Action { wait, north, south, west, east, interact, pulse, note, dodge, respawn };
enum class Result { accepted, invalid, replay, locked, out_of_range, exhausted, cooldown, no_effect };
struct Player {
    Point pos{1,1}; int hp=100, mana=100, xp=0, relic=0;
    unsigned stage=0, collected=0, phrase_count=0, downs=0;
    bool contributed=false;
    std::array<int,3> phrase{};
    std::uint64_t sequence=0, ready=0, evade_until=0;
};
class World {
    std::array<Player,2> party_{};
    unsigned count_; std::uint64_t tick_=0;
    Point enemy_{10,5}; int hp_=100;
    int target_=-1; Point strike_{}; std::uint64_t hit_at_=0;
    bool passable(Point p) const {
        return p.x>=1 && p.x<=11 && p.y>=1 && p.y<=7 && !(p.x==6 && p.y!=3 && p.y!=5);
    }
    void harm(Player& p,int damage,int cost,int range) {
        p.mana-=cost; p.ready=tick_+2;
        if (distance(p.pos,enemy_)>range) return; // checked by caller
        p.contributed=true; hp_=std::max(0,hp_-damage);
        if (hp_==0) { target_=-1; for(unsigned i=0;i<count_;++i) {
            auto& q=party_[i]; if(q.contributed && q.stage==2) { q.stage=3; q.xp+=50; }
        }}
    }
    Result cast(Player& p,int damage,int cost,int range) {
        if(p.stage!=2 || hp_<=0) return Result::locked;
        if(distance(p.pos,enemy_)>range) return Result::out_of_range;
        if(p.ready>tick_) return Result::cooldown;
        if(p.mana<cost) return Result::exhausted;
        harm(p,damage,cost,range); return Result::accepted;
    }
public:
    explicit World(unsigned players=1):count_(std::clamp(players,1u,2u)){}
    const Player& player(unsigned id) const { return party_.at(id); }
    unsigned count() const { return count_; }
    std::uint64_t tick() const { return tick_; }
    Point enemy() const { return enemy_; } int enemy_hp() const { return hp_; }
    int target() const { return target_; } Point strike() const { return strike_; }
    bool walkable(Point p) const { return passable(p); }
    // Each accepted transport command consumes its monotonic sequence, even if gameplay rejects it.
    // One command per actor per step; simulation advances separately at fixed ticks.
    Result command(unsigned id,std::uint64_t seq,Action a,int arg=0) {
        if(id>=count_ || seq==0 || static_cast<unsigned>(a)>static_cast<unsigned>(Action::respawn) || (a==Action::note && (arg<0||arg>11))) return Result::invalid;
        auto& p=party_[id]; if(seq<=p.sequence) return Result::replay;
        if(acted_[id]) return Result::cooldown;
        p.sequence=seq; acted_[id]=true;
        if(a==Action::respawn) {
            if(p.hp>0) return Result::no_effect;
            p.pos=keeper; p.hp=100; p.mana=100; p.phrase_count=0; p.ready=tick_+2; p.evade_until=0; return Result::accepted;
        }
        if(p.hp<=0) return Result::locked;
        if(a==Action::wait) return Result::accepted;
        if(a==Action::interact) {
            if(distance(p.pos,keeper)<=1) {
                if(p.stage==0) { p.stage=1; return Result::accepted; }
                if(p.stage==3) { p.stage=4; p.relic=1; p.xp+=100; return Result::accepted; }
            }
            if(p.stage==1) for(unsigned n=0;n<shards.size();++n) {
                if(distance(p.pos,shards[n])==0 && !(p.collected&(1u<<n))) {
                    p.collected|=1u<<n; if(p.collected==7) p.stage=2; return Result::accepted;
                }
            }
            return Result::no_effect;
        }
        if(a==Action::pulse) return cast(p,25,12,3);
        if(a==Action::note) {
            if(p.stage!=2 || hp_<=0) return Result::locked;
            p.phrase[p.phrase_count++]=arg;
            if(p.phrase_count<3) return Result::accepted;
            p.phrase_count=0;
            int third=(p.phrase[1]-p.phrase[0]+12)%12, fifth=(p.phrase[2]-p.phrase[0]+12)%12;
            if(fifth==7 && third==4) return cast(p,45,20,4);
            if(fifth==7 && third==3) { auto r=cast(p,35,18,4); if(r==Result::accepted) p.hp=std::min(100,p.hp+15); return r; }
            return Result::no_effect;
        }
        if(a==Action::dodge) { if(p.mana<8) return Result::exhausted; p.mana-=8; p.evade_until=tick_+1; return Result::accepted; }
        Point to=p.pos; if(a==Action::north) --to.y; if(a==Action::south) ++to.y; if(a==Action::west) --to.x; if(a==Action::east) ++to.x;
        if(!passable(to)) return Result::locked;
        p.pos=to; return Result::accepted;
    }
    void step() {
        ++tick_; acted_.fill(false);
        for(unsigned i=0;i<count_;++i) if(party_[i].hp>0) party_[i].mana=std::min(100,party_[i].mana+2);
        if(hp_<=0) {
            for(unsigned i=0;i<count_;++i) if(party_[i].stage==2) {
                enemy_=chapel; hp_=100; target_=-1;
                for(auto& q:party_) q.contributed=false;
                break;
            }
            return;
        }
        if(target_>=0 && tick_>=hit_at_) {
            auto& p=party_[static_cast<unsigned>(target_)];
            if(p.hp>0 && distance(p.pos,strike_)<=1 && p.evade_until<tick_) {
                p.hp=std::max(0,p.hp-22); if(p.hp==0) {++p.downs; p.phrase_count=0;}
            }
            target_=-1; return;
        }
        if(target_>=0) return;
        int best=5, who=-1;
        for(unsigned i=0;i<count_;++i) {const auto& p=party_[i]; int d=distance(p.pos,enemy_); if(p.hp>0 && p.stage==2 && d<best) {best=d;who=static_cast<int>(i);}}
        if(who<0) return;
        const auto dest=party_[static_cast<unsigned>(who)].pos;
        if(best<=2) {target_=who; strike_=dest;hit_at_=tick_+1;return;}
        Point move=enemy_; if(dest.x!=move.x) move.x+=(dest.x>move.x?1:-1); else if(dest.y!=move.y) move.y+=(dest.y>move.y?1:-1);
        if(passable(move)) enemy_=move;
    }
private: std::array<bool,2> acted_{};
};
}
