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

-- 005: parts, layout, sets, width, height (contracts/template.md)
for _, v in ipairs( { 'hair/hair_03,eye/eye_12', 'hair/hair 03', 'extra', ' a/b , c/d ' } ) do
	check( ok{ 'x', parts = v }, 'parts ok: ' .. v )
end
for _, v in ipairs( { 'hair//x', '/x', 'x/', 'hair/../x', 'hair/.x', 'hair/x?y', 'a/b,,c//d' } ) do
	check( not ok{ 'x', parts = v }, 'parts bad: ' .. v )
end
local many = {}
for i = 1, 33 do many[#many + 1] = 'g/p' .. i end
check( ok{ 'x', parts = table.concat( many, ',', 1, 32 ) }, '32 parts ok' )
check( not ok{ 'x', parts = table.concat( many, ',' ) }, '33 parts bad' )
for _, v in ipairs( { '', 'builder' } ) do check( ok{ 'x', layout = v }, 'layout ok: ' .. v ) end
for _, v in ipairs( { 'Builder', 'grid' } ) do check( not ok{ 'x', layout = v }, 'layout bad: ' .. v ) end
check( ok{ 'x', sets = 'portrait, acquire 05,costume Moonlight' }, 'sets ok' )
for _, v in ipairs( { 'a/b', '..', 'x?y' } ) do check( not ok{ 'x', sets = v }, 'sets bad: ' .. v ) end
for _, v in ipairs( { '400px', '60%', '100%' } ) do check( ok{ 'x', width = v }, 'width ok: ' .. v ) end
for _, v in ipairs( { '400', 'px', '40em', '-5px', '50% ; color:red', 'calc(1px)' } ) do check( not ok{ 'x', width = v }, 'width bad: ' .. v ) end
check( ok{ 'x', height = '300px' }, 'height ok' )
for _, v in ipairs( { '300', '30%', '3em', '300px;x' } ) do check( not ok{ 'x', height = v }, 'height bad: ' .. v ) end

local o = run{ 'x', parts = 'hair/a, eye/b', layout = 'builder', sets = 'portrait' }
check( o:find( 'data-parts="hair/a, eye/b"', 1, true ) and o:find( 'data-layout="builder"', 1, true ) and o:find( 'data-sets="portrait"', 1, true ), 'new attrs' )
check( run{ 'x', parts = 'a//b' }:find( 'Category:Pages with broken Spine players', 1, true ), 'bad parts category' )
check( run{ 'x', layout = 'grid' }:find( 'Category:Pages with broken Spine players', 1, true ), 'bad layout category' )

-- size (research R8): column width, 16:9 unless width/height say otherwise
check( run{ 'x' }:find( 'style="width:100%;max-width:100%;aspect-ratio:16/9;max-height:70vh"', 1, true ), 'default size' )
check( run{ 'x', width = '400px' }:find( 'style="width:400px;max-width:100%;aspect-ratio:16/9;max-height:70vh"', 1, true ), 'width only' )
check( run{ 'x', width = '60%', height = '300px' }:find( 'style="width:60%;max-width:100%;height:300px"', 1, true ), 'width and height' )
check( not run{ 'x', height = '300px' }:find( 'max-height', 1, true ), 'height= has no cap' )

print( 'ok' )
