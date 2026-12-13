#pragma once
#include "RuleSupport.h"
namespace skelly::slice {
// Portable deterministic vertical-slice rules. One instance per private encounter.
// The transport must authenticate actor IDs; no client-supplied time or damage.
struct Point { int x{}, y{}; };
inline int distance(Point a, Point b) { return support::abs(a.x-b.x)+support::abs(a.y-b.y); }
inline constexpr Point keeper{1,1}, chapel{10,5};
inline constexpr support::array<Point,3> shards{{{3,1},{5,3},{7,5}}};
enum class Action { wait, north, south, west, east, interact, pulse, note, dodge, respawn, rest };
enum class Result { accepted, invalid, replay, locked, out_of_range, exhausted, cooldown, no_effect };
struct Player {
    Point pos{1,1}; int hp=100, mana=100, xp=0, relic=0;
    unsigned stage=0, collected=0, phrase_count=0, downs=0;
    bool contributed=false, seal=false;
    support::array<int,3> phrase{};
    support::uint64_t sequence=0, ready=0, evade_until=0;
};
class World {
    support::array<Player,2> party_{};
    unsigned count_; unsigned layout_; support::uint64_t tick_=0;
    Point enemy_{10,5}; int hp_=100;
    int target_=-1; Point strike_{}; support::uint64_t hit_at_=0;
    int max_hp()const{return 100+int(layout_)*20;}
    Point goal()const{return layout_==1?Point{10,2}:layout_==2?Point{10,6}:chapel;}
    bool line_clear(Point a,Point b) const {
        // Search a shortest cardinal route: walls cannot be bypassed by spells.
        bool seen[13][9]{}; Point queue[117]{}; int head=0,tail=0;
        queue[tail++]=a; seen[a.x][a.y]=true;
        while(head<tail){Point p=queue[head++]; if(distance(p,b)==0)return true;
            const Point dirs[]={{0,-1},{0,1},{-1,0},{1,0}}; for(Point d:dirs){Point n{p.x+d.x,p.y+d.y};
                if(passable(n)&&!seen[n.x][n.y]&&distance(n,b)<distance(p,b)){seen[n.x][n.y]=true;queue[tail++]=n;}}
        }return false;
    }
    bool passable(Point p) const {
        if(p.x<1||p.x>11||p.y<1||p.y>7)return false;
        if(layout_==1)return !(p.y==4 && p.x!=3 && p.x!=9) && !(p.x==6 && p.y<4 && p.y!=2);
        if(layout_==2)return !(p.x==4 && p.y!=2 && p.y!=6) && !(p.x==8 && p.y!=3 && p.y!=6);
        return !(p.x==6 && p.y!=3 && p.y!=5);
    }
    void harm(Player& p,int damage,int cost,int range) {
        p.mana-=cost; p.ready=tick_+2;
        if (distance(p.pos,enemy_)>range) return; // checked by caller
        p.contributed=true; hp_=support::max(0,hp_-damage);
        if (hp_==0) { target_=-1; for(unsigned i=0;i<count_;++i) {
            auto& q=party_[i]; if(q.contributed && q.stage==2) { q.stage=3; q.xp+=50; }
        }}
    }
    Result cast(Player& p,int damage,int cost,int range) {
        if(p.stage!=2 || hp_<=0) return Result::locked;
        if(distance(p.pos,enemy_)>range || (layout_ && !line_clear(p.pos,enemy_))) return Result::out_of_range;
        if(p.ready>tick_) return Result::cooldown;
        if(p.mana<cost) return Result::exhausted;
        harm(p,damage,cost,range); return Result::accepted;
    }
public:
    explicit World(unsigned players=1,unsigned layout=0):count_(support::clamp(players,1u,2u)),layout_(support::clamp(layout,0u,2u)){enemy_=goal();hp_=max_hp();}
    Point marker(unsigned n)const {
        if(n>=3)return keeper;
        if(layout_==1){const Point pts[]={{3,2},{3,6},{9,6}};return pts[n];}
        if(layout_==2){const Point pts[]={{2,6},{6,2},{10,3}};return pts[n];}
        return shards[n];
    }
    int enemy_max_hp()const{return max_hp();}
    unsigned layout()const{return layout_;}
    const Player& player(unsigned id) const { return party_.at(id); }
    unsigned count() const { return count_; }
    support::uint64_t tick() const { return tick_; }
    Point enemy() const { return enemy_; } int enemy_hp() const { return hp_; }
    int target() const { return target_; } Point strike() const { return strike_; }
    bool walkable(Point p) const { return passable(p); }
    // Each accepted transport command consumes its monotonic sequence, even if gameplay rejects it.
    // One command per actor per step; simulation advances separately at fixed ticks.
    Result command(unsigned id,support::uint64_t seq,Action a,int arg=0) {
        if(id>=count_ || seq==0 || static_cast<unsigned>(a)>static_cast<unsigned>(Action::rest) || (a==Action::note && (arg<0||arg>11))) return Result::invalid;
        auto& p=party_[id]; if(seq<=p.sequence) return Result::replay;
        if(acted_[id]) return Result::cooldown;
        p.sequence=seq; acted_[id]=true;
        if(a==Action::respawn) {
            if(p.hp>0) return Result::no_effect;
            p.pos=keeper; p.hp=100; p.mana=100; p.phrase_count=0; p.ready=tick_+2; p.evade_until=0; return Result::accepted;
        }
        if(p.hp<=0) return Result::locked;
        if(a==Action::wait) return Result::accepted;
        if(a==Action::rest){if(distance(p.pos,keeper)>1)return Result::out_of_range;p.hp=100;p.mana=100;p.phrase_count=0;return Result::accepted;}
        if(a==Action::interact) {
            if(distance(p.pos,keeper)<=1) {
                if(p.stage==0) { p.stage=1; return Result::accepted; }
                if(p.stage==3) { p.stage=4; p.relic=1; p.xp+=100; return Result::accepted; }
            }
            if(p.stage==1) for(unsigned n=0;n<shards.size();++n) {
                if(distance(p.pos,marker(n))==0 && !(p.collected&(1u<<n))) {
                    if(layout_ && n==2 && !p.seal)return Result::locked;
                    p.phrase_count=0;p.collected|=1u<<n; if(p.collected==7) p.stage=2; return Result::accepted;
                }
            }
            return Result::no_effect;
        }
        if(a==Action::pulse) return cast(p,25,12,3);
        if(a==Action::note) {
            bool puzzle=layout_ && p.stage==1 && p.collected==3 && distance(p.pos,marker(2))==0 && !p.seal;
            if(!puzzle && (p.stage!=2 || hp_<=0)) return Result::locked;
            p.phrase[p.phrase_count++]=arg;
            if(p.phrase_count<3) return Result::accepted;
            p.phrase_count=0;
            int third=(p.phrase[1]-p.phrase[0]+12)%12, fifth=(p.phrase[2]-p.phrase[0]+12)%12;
            if(puzzle){if(fifth==7 && third==(layout_==1?4:3)){p.seal=true;return Result::accepted;}return Result::no_effect;}
            if(fifth==7 && third==4) return cast(p,45,20,4);
            if(fifth==7 && third==3) { auto r=cast(p,35,18,4); if(r==Result::accepted) p.hp=support::min(100,p.hp+15); return r; }
            return Result::no_effect;
        }
        if(a==Action::dodge) { if(p.mana<8) return Result::exhausted; p.mana-=8; p.evade_until=tick_+1; return Result::accepted; }
        Point to=p.pos; if(a==Action::north) --to.y; if(a==Action::south) ++to.y; if(a==Action::west) --to.x; if(a==Action::east) ++to.x;
        if(!passable(to)) return Result::locked;
        p.pos=to;if(p.stage==1)p.phrase_count=0; return Result::accepted;
    }
    void step() {
        ++tick_; acted_.fill(false);
        for(unsigned i=0;i<count_;++i) if(party_[i].hp>0) party_[i].mana=support::min(100,party_[i].mana+2);
        if(hp_<=0) {
            for(unsigned i=0;i<count_;++i) if(party_[i].stage==2) {
                enemy_=goal(); hp_=max_hp(); target_=-1;
                for(auto& q:party_) q.contributed=false;
                break;
            }
            return;
        }
        if(target_>=0 && tick_>=hit_at_) {
            auto& p=party_[static_cast<unsigned>(target_)];
            if(p.hp>0 && distance(p.pos,strike_)<=1 && p.evade_until<tick_ && (!layout_||line_clear(enemy_,p.pos))) {
                p.hp=support::max(0,p.hp-(22+int(layout_)*2)); if(p.hp==0) {++p.downs; p.phrase_count=0;}
            }
            target_=-1; return;
        }
        if(target_>=0) return;
        int best=5, who=-1;
        for(unsigned i=0;i<count_;++i) {const auto& p=party_[i]; int d=distance(p.pos,enemy_); if(p.hp>0 && p.stage==2 && d<best) {best=d;who=static_cast<int>(i);}}
        if(who<0) return;
        const auto dest=party_[static_cast<unsigned>(who)].pos;
        if(best<=2 && (!layout_||line_clear(enemy_,dest))) {target_=who; strike_=dest;hit_at_=tick_+1;return;}
        Point move=enemy_; if(dest.x!=move.x) move.x+=(dest.x>move.x?1:-1); else if(dest.y!=move.y) move.y+=(dest.y>move.y?1:-1);
        if(!layout_){if(passable(move))enemy_=move;return;}
        // Bounded BFS around dungeon walls; only the first step is applied.
        Point queue[117]{}, first[13][9]{}; bool seen[13][9]{}; int head=0,tail=0;
        queue[tail++]=enemy_;seen[enemy_.x][enemy_.y]=true;
        const Point dirs[]={{1,0},{-1,0},{0,1},{0,-1}};
        while(head<tail){Point p=queue[head++]; if(distance(p,dest)==0){enemy_=first[p.x][p.y];return;}
            for(Point d:dirs){Point n{p.x+d.x,p.y+d.y};if(passable(n)&&!seen[n.x][n.y]){seen[n.x][n.y]=true;first[n.x][n.y]=distance(p,enemy_)==0?n:first[p.x][p.y];queue[tail++]=n;}}}
    }
private: support::array<bool,2> acted_{};
};
}
