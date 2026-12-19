#include "../firmware/DishwasherReminder.h"
#include <cassert>
#include <cstdio>
int main(){
  using R=DishwasherReminder; using P=R::Program; using D=R::Door;
  R r;r.observe(P::Finished,D::Closed);assert(!r.due(0));
  r.observe(P::Running,D::Closed);assert(!r.due(0));
  r.observe(P::Finished,D::Closed);assert(r.due(100));
  r.recordAttempt(100,true);assert(!r.due(100+R::RepeatMs-1));assert(r.due(100+R::RepeatMs));
  r.invalidate();assert(!r.due(100+R::RepeatMs));r.observe(P::Finished,D::Closed);assert(r.due(100+R::RepeatMs));
  r.observe(P::Finished,D::Open);assert(!r.pending());r.observe(P::Finished,D::Closed);assert(!r.due(0));
  r.observe(P::Running,D::Closed);r.observe(P::Finished,D::Unknown);assert(!r.due(0));
  r.observe(P::Finished,D::Closed);assert(r.due(0));r.recordAttempt(UINT32_MAX-100,false);
  assert(!r.due(0));assert(r.due(R::RetryMs-101));
  r.observe(P::Running,D::Closed);assert(!r.pending());
  puts("Reminder state machine: passed");
}
