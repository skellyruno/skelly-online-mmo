// Exports the authoritative collision grid, spawn, objectives and guardian.
// This is an original tool inspired by the separate map tooling in MMORPGs.
#include "AwakeningRules.h"
#include <array>
#include <iostream>
#include <stdexcept>
using namespace skelly::slice;
int main(){
    const std::array<const char*,3> ids{{"lantern_woods","sunken_chapel","sealed_vault"}};
    std::cout<<"{\"version\":1,\"width\":13,\"height\":9,\"tileSizeCm\":200,\"regions\":[";
    for(unsigned c=0;c<ids.size();++c){
        const World w(1,c);std::array<Point,117> q{};bool seen[13][9]{};unsigned head=0,tail=0,open=0;
        const auto start=w.player(0).pos;
        if(!w.walkable(start))throw std::runtime_error("Invalid spawn");
        q[tail++]=start;seen[start.x][start.y]=true;
        const std::array<Point,4> dirs{{{0,-1},{0,1},{-1,0},{1,0}}};
        while(head<tail){auto p=q[head++];for(auto d:dirs){Point n{p.x+d.x,p.y+d.y};if(w.walkable(n)&&!seen[n.x][n.y]){seen[n.x][n.y]=true;q[tail++]=n;}}}
        for(int y=0;y<9;++y)for(int x=0;x<13;++x)if(w.walkable({x,y}))++open;
        if(open!=tail)throw std::runtime_error("Unreachable walkable area");
        const auto guardian=w.enemy();if(!seen[guardian.x][guardian.y])throw std::runtime_error("Unreachable guardian");
        if(c)std::cout<<',';
        std::cout<<"{\"id\":\""<<ids[c]<<"\",\"spawn\":["<<start.x<<','<<start.y<<"],\"guardian\":["<<guardian.x<<','<<guardian.y<<"],\"guardianHP\":"<<w.enemy_max_hp()<<",\"walkableCount\":"<<open<<",\"rows\":[";
        for(int y=0;y<9;++y){if(y)std::cout<<',';std::cout<<'"';for(int x=0;x<13;++x)std::cout<<(w.walkable({x,y})?'.':'#');std::cout<<'"';}
        std::cout<<"],\"objectives\":[";
        std::array<Point,3> objectives{};
        for(unsigned n=0;n<3;++n){auto p=w.marker(n);if(!w.walkable(p)||!seen[p.x][p.y]||distance(p,start)==0||distance(p,guardian)==0)throw std::runtime_error("Invalid objective");for(unsigned j=0;j<n;++j)if(distance(p,objectives[j])==0)throw std::runtime_error("Duplicate objective");objectives[n]=p;if(n)std::cout<<',';std::cout<<'['<<p.x<<','<<p.y<<']';}
        std::cout<<"]}";
    }
    std::cout<<"]}\n";
}
