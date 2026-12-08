-- Run from the repository root: lua tests/spine.check.lua
-- Cases are the tables in specs/004-external-assets/contracts/template.md (shared with spine.check.js).
mw = {} -- stub; the module needs nothing from mw in _check
local p = dofile( 'wiki/Module/Spine.lua' )

local function ok( args ) return p._check( args ) == nil end
local n = 0
local function check( cond, msg ) n = n + 1; assert( cond, msg ) end

for _, v in ipairs( { 'GingerBrave', 'Pure Vanilla', 'acquire 05', 'v1.2' } ) do
	check( ok{ v }, 'name ok: ' .. v )
	check( ok{ 'x', v, type = v }, 'set/type ok: ' .. v )
end
for _, v in ipairs( { '', '..', '.hidden', 'a/b', 'x?y', 'x#y', 'x\\y', 'http:' } ) do
	check( not ok{ v }, 'name bad: ' .. v )
	if v ~= '' then
		check( not ok{ 'x', v }, 'set bad: ' .. v )
		check( not ok{ 'x', type = v }, 'type bad: ' .. v )
	end
end
check( ok{ 'x', type = '' }, 'empty type ok' )

check( ok{ 'x', game = 'Crk' }, 'game ok' )
for _, v in ipairs( { 'crk', 'CRK', 'Crk1' } ) do
	check( not ok{ 'x', game = v }, 'game bad: ' .. v )
end

local u = 'https://a.example/x.skel'
check( ok{ skeleton = u, atlas = u }, 'url ok' )
check( not ok{ skeleton = 'http://a.example/x.skel', atlas = u }, 'http bad' )
check( not ok{ skeleton = u }, 'one of two bad' )
check( not ok{ 'x', skeleton = u, atlas = u }, 'name with urls bad' )
check( not ok{}, 'nothing bad' )

-- main: output and error category
local function run( args ) return p.main{ getParent = function() return { args = args } end } end
local out = run{ 'GingerBrave', skin = 'a"b', type = 'cookies', fallback = 'F.png' }
check( out:find( 'data-skin="a&quot;b"', 1, true ), 'escaped' )
check( out:find( 'data-set="default"', 1, true ) and out:find( 'data-type="cookies"', 1, true ), 'attrs' )
check( out:find( '[[File:F.png|link=|frameless]]', 1, true ), 'fallback' )
check( run{ 'x' }:find( '<span class="spine-notice">', 1, true ), 'notice span' )
check( not run{ 'x', fallback = 'F.png' }:find( 'spine-notice', 1, true ), 'no notice with fallback' )
check( run{ 'a/b' }:find( '[[Category:Pages with broken Spine players]]', 1, true ), 'category' )

-- preload
for _, v in ipairs( { 'yes', 'Y', ' true ', '1', 'on' } ) do
	check( run{ 'x', preload = v }:find( 'data-preload="1"', 1, true ), 'preload yes: ' .. v )
end
for _, v in ipairs( { 'no', '0', 'false', '', 'maybe' } ) do
	check( run{ 'x', preload = v }:find( 'data-preload=""', 1, true ), 'preload no: ' .. v )
end
check( run{ 'x' }:find( 'data-preload=""', 1, true ), 'preload absent' )

print( 'ok' )
