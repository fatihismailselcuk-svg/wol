#include "../firmware/DishwasherCompletion.h"
#include <cassert>
#include <iostream>
int main(){
  using C=DishwasherCompletion;
  using S=C::State;
  C c;
  constexpr uint32_t t=1797769200;
  assert(!c.observe(S::Finished,t)); // initial finished is not a timestamp
  assert(c.finishedAt()==0);
  assert(!c.observe(S::Running,t));
  assert(!c.observe(S::Paused,t+100));
  assert(c.observe(S::Finished,t+200));
  assert(c.finishedAt()==t+200);
  assert(!c.observe(S::Finished,t+260));
  assert(!c.observe(S::Idle,t+300)); // auto-off / door open retains the time
  c.invalidate();
  assert(c.finishedAt()==t+200);
  assert(c.observe(S::Running,t+500)); // new run clears the time
  assert(c.finishedAt()==0);
  c.invalidate();
  assert(!c.observe(S::Finished,t+600)); // no guess after loss
  c.observe(S::Running,t+700);
  c.observe(S::Idle,t+750); // canceled
  assert(!c.observe(S::Finished,t+800));
  c.observe(S::Running,t+900);
  assert(!c.observe(S::Finished,0)); // invalid wall clock
  assert(c.finishedAt()==0);
  c.observe(S::Running,t+1000);
  assert(c.observe(S::Finished,t+1200));
  std::cout<<"PASS: completion observed once; auto-off, reconnect, new cycle, cancellation, invalid time\n";
}
