import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,within,fireEvent,cleanup} from '@testing-library/react';
const route=vi.hoisted(()=>({pathname:'/app'}));
vi.mock('next/navigation',()=>({usePathname:()=>route.pathname}));
import {AppShell,AppIdentity,RouteSkeleton,appDestinations} from '@/components/navigation/app-shell';

beforeEach(()=>{route.pathname='/app';Object.defineProperties(HTMLDialogElement.prototype,{showModal:{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','');}},close:{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');}}});});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('shared authenticated navigation, independent of page data',()=>{
 it.each(appDestinations)('all destinations remain available on $href including loading/error content',item=>{
  route.pathname=item.href;render(<AppShell><main aria-busy="true">Page pending</main></AppShell>);
  const nav=screen.getByRole('navigation',{name:'ပင်မမီနူး'});expect(within(nav).getAllByRole('link')).toHaveLength(8);
  expect(within(nav).getByRole('link',{current:'page'})).toHaveAttribute('href',item.href);
  expect(screen.getByRole('navigation',{name:'မိုဘိုင်းမီနူး'})).toBeInTheDocument();
  for(const link of within(nav).getAllByRole('link'))expect(link).toHaveAttribute('href',expect.stringMatching(/^\/app/));
 });
 it('keeps the same sidebar DOM when only the route content changes',()=>{
  const {rerender}=render(<AppShell><main>Dashboard</main></AppShell>),nav=screen.getByRole('navigation',{name:'ပင်မမီနူး'});
  route.pathname='/app/planning';rerender(<AppShell><RouteSkeleton/></AppShell>);expect(screen.getByRole('navigation',{name:'ပင်မမီနူး'})).toBe(nav);
  expect(within(nav).getByRole('link',{current:'page'})).toHaveAttribute('href','/app/planning');expect(screen.getByRole('status')).toHaveTextContent('စာရင်းများ တင်နေပါသည်');
  route.pathname='/app/ai';rerender(<AppShell><main role="alert">Could not load data</main></AppShell>);expect(screen.getByRole('navigation',{name:'ပင်မမီနူး'})).toBe(nav);
 });
 it('uses streamed account language/name without a browser data request or storage',()=>{
  const fetch=vi.spyOn(globalThis,'fetch');render(<AppShell><AppIdentity language="en" name="Test account"/><RouteSkeleton/></AppShell>);
  expect(screen.getByRole('navigation',{name:'Primary navigation'})).toBeInTheDocument();expect(screen.getByText('Test account')).toBeVisible();expect(screen.getByRole('heading',{name:'Home'})).toBeVisible();expect(fetch).not.toHaveBeenCalled();
 });
 it('mobile More exposes wallets, reports, calendar and settings without hiding the core four routes',()=>{
  render(<AppShell><AppIdentity language="en" name="Test"/></AppShell>);
  const mobile=screen.getByRole('navigation',{name:'Mobile navigation'});expect(within(mobile).getAllByRole('link')).toHaveLength(4);
  fireEvent.click(within(mobile).getByRole('button',{name:'More'}));const menu=screen.getByRole('dialog',{name:'All pages'});
  for(const name of ['Wallets','Reports','Calendar','Settings'])expect(within(menu).getByRole('link',{name})).toBeVisible();
  fireEvent.click(within(menu).getByRole('button',{name:'Close menu'}));expect(menu).not.toHaveAttribute('open');
 });
 it('route changes close the More dialog and select a secondary destination',()=>{
  const {rerender}=render(<AppShell><AppIdentity language="en" name="Test"/></AppShell>);fireEvent.click(screen.getByRole('button',{name:'More'}));
  route.pathname='/app/calendar';rerender(<AppShell><AppIdentity language="en" name="Test"/></AppShell>);expect(screen.getByRole('button',{name:'More'})).toHaveClass('selected');expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
 });
 it('does not label every page change as opening the account or display fabricated amounts',()=>{
  route.pathname='/app/ai';render(<AppShell><AppIdentity language="en" name="Test"/><RouteSkeleton/></AppShell>);
  expect(screen.getByRole('heading',{name:'AI Assistant'})).toBeVisible();expect(screen.queryByText(/အကောင့်ကို ဖွင့်နေ/)).not.toBeInTheDocument();expect(screen.queryByText(/MMK$/)).not.toBeInTheDocument();
 });
});
