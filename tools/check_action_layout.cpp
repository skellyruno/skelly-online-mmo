#include "ActionLayoutIO.h"
#include <fstream>
#include <iostream>
#include <string>
int main(int argc,char** argv){if(argc!=2)return 2;std::ifstream f(argv[1],std::ios::binary);if(!f)return 2;std::string text;char c;while(f.get(c)){if(text.size()>=20000)return 2;text.push_back(c);}skelly::action::Layout m;if(!skelly::action::readLayout(text,m))return 1;skelly::action::Dungeon d(m);if(!d.walkable(d.hero(0).pos)||d.boss().hp!=m.guardianHP)return 1;std::cout<<"Loaded native action map "<<m.width<<"x"<<m.height<<'\n';}
