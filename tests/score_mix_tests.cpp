#include "ScoreMix.h"
#include <cmath>
#include <iostream>
#include <stdexcept>
int main(){skelly::audio::ScoreMix a,b;int checks=0;auto check=[&](bool v){++checks;if(!v)throw std::runtime_error("mix check");};
for(int i=0;i<60;++i)a.update(1.f/60,true,false);
for(int i=0;i<30;++i)b.update(1.f/30,true,false);
for(int i=0;i<3;++i)check(std::abs(a.gains[i]-b.gains[i])<.0001f);
check(a.gains[1]>.79f);for(int i=0;i<90;++i)a.update(1.f/60,false,true);check(a.gains[2]>.74f);check(a.gains[1]<.04f);auto old=a.gains;a.update(-1,false,false);check(old==a.gains);
for(int i=0;i<90;++i){a.update(1.f/60,false,false);}check(a.gains[0]>.74f);check(a.gains[2]<.04f);for(float v:a.gains)check(v>=0&&v<=1);std::cout<<checks<<" score mix assertions passed\n";}
