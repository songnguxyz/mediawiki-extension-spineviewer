-- Module:Spine: checks the arguments of {{Spine}} and emits the player placeholder.
-- Folder name rule and cases: specs/004-external-assets/contracts/template.md
local p = {}

local function trim( s )
	return ( tostring( s or '' ):gsub( '^%s+', '' ):gsub( '%s+$', '' ) )
end

-- ponytail: Lua patterns have no alternation, so the rule is two classes (first char, rest).
local function folderOk( s )
	return s:match( '^[A-Za-z0-9_%- ][A-Za-z0-9_%-%. ]*$' ) ~= nil
end

-- Comma list -> trimmed non-empty entries.
local function list( s )
	local out = {}
	for item in ( s .. ',' ):gmatch( '([^,]*),' ) do
		item = trim( item )
		if item ~= '' then out[#out + 1] = item end
	end
	return out
end

-- Returns nil when the arguments are fine, else an error message.
function p._check( args )
	local name, set, typ, game = trim( args[1] ), trim( args[2] ), trim( args.type ), trim( args.game )
	local skel, atlas = trim( args.skeleton ), trim( args.atlas )
	if name == '' then
		if skel == '' or atlas == '' then
			return 'give a name, or both skeleton= and atlas='
		end
	elseif skel ~= '' or atlas ~= '' then
		return 'a name cannot be combined with skeleton= or atlas='
	elseif not folderOk( name ) then
		return 'bad name: ' .. name
	end
	if set ~= '' and not folderOk( set ) then
		return 'bad set: ' .. set
	end
	if typ ~= '' and not folderOk( typ ) then
		return 'bad type: ' .. typ
	end
	if game ~= '' and not game:match( '^[A-Z][a-z]+$' ) then
		return 'bad game: ' .. game
	end
	if ( skel ~= '' and skel:sub( 1, 8 ) ~= 'https://' ) or ( atlas ~= '' and atlas:sub( 1, 8 ) ~= 'https://' ) then
		return 'skeleton and atlas must start with https://'
	end
	local layout, width, height = trim( args.layout ), trim( args.width ), trim( args.height )
	if layout ~= '' and layout ~= 'builder' then
		return 'bad layout: ' .. layout
	end
	if width ~= '' and not ( width:match( '^%d+px$' ) or width:match( '^%d+%%$' ) ) then
		return 'bad width: ' .. width
	end
	if height ~= '' and not height:match( '^%d+px$' ) then
		return 'bad height: ' .. height
	end
	for _, s in ipairs( list( trim( args.sets ) ) ) do
		if not folderOk( s ) then
			return 'bad set: ' .. s
		end
	end
	local parts = list( trim( args.parts ) )
	if #parts > 32 then
		return 'too many parts (32 at most)'
	end
	for _, part in ipairs( parts ) do
		-- every "/" piece follows the folder rule (so "//", a leading or trailing "/" fail)
		for piece in ( part .. '/' ):gmatch( '([^/]*)/' ) do
			if not folderOk( piece ) then
				return 'bad part: ' .. part
			end
		end
	end
	return nil
end

local function esc( s )
	return ( s:gsub( '&', '&amp;' ):gsub( '<', '&lt;' ):gsub( '>', '&gt;' ):gsub( '"', '&quot;' ) )
end

-- {{Yesno}} yes values (data-model.md Set address).
local YES = { yes = true, y = true, ['true'] = true, t = true, on = true, ['1'] = true }
function p._yes( v )
	return YES[ trim( v ):lower() ] == true
end

function p.main( frame )
	local args = frame:getParent().args
	local err = p._check( args )
	if err then
		return '<strong class="error">Spine: ' .. esc( err ) .. '</strong>[[Category:Pages with broken Spine players]]'
	end
	local set = trim( args[2] )
	if set == '' then
		set = 'default'
	end
	local inner = '<span class="spine-notice">Animated preview needs JavaScript and WebGL.</span>'
	local fb = trim( args.fallback )
	if fb ~= '' and not fb:find( '[%[%]|{}<>]' ) then
		inner = '[[File:' .. fb .. '|link=|frameless]]'
	end
	local out = {}
	for _, kv in ipairs( {
		{ 'name', trim( args[1] ) }, { 'set', set }, { 'game', trim( args.game ) },
		{ 'type', trim( args.type ) }, { 'skeleton', trim( args.skeleton ) },
		{ 'atlas', trim( args.atlas ) }, { 'animation', trim( args.animation ) },
		{ 'animations', trim( args.animations ) }, { 'skin', trim( args.skin ) },
		{ 'preload', p._yes( args.preload ) and '1' or '' }, { 'parts', trim( args.parts ) },
		{ 'layout', trim( args.layout ) }, { 'sets', trim( args.sets ) },
	} ) do
		out[#out + 1] = 'data-' .. kv[1] .. '="' .. esc( kv[2] ) .. '"'
	end
	return '<div class="spine-player-placeholder" ' .. table.concat( out, ' ' ) ..
		' style="width:' .. ( trim( args.width ) ~= '' and trim( args.width ) or '100%' ) .. ';max-width:100%;' ..
		( trim( args.height ) ~= '' and 'height:' .. trim( args.height ) or 'aspect-ratio:16/9;max-height:70vh' ) .. '">' .. inner .. '</div>'
end

return p
