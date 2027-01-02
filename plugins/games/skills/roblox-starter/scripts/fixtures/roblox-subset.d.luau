-- Only the part of Roblox that the template uses, written by hand from the documentation, so the
-- type step can be tested without a download. It proves nothing about the rest of Roblox: a real
-- project needs the full definitions that check-game.mjs names.
declare extern type RBXScriptConnection with
	function Disconnect(self): ()
end
declare extern type RBXScriptSignal with
	function Connect(self, handler: (...any) -> ...any): RBXScriptConnection
	function Wait(self): ...any
end
declare extern type EnumItem with
	Name: string
end
declare extern type EnumAutomaticSize extends EnumItem with end
declare extern type EnumFillDirection extends EnumItem with end
declare extern type EnumPlayerPresence extends EnumItem with end
declare extern type EnumReceiptDecision extends EnumItem with end
declare extern type EnumReceiptType extends EnumItem with end
declare extern type EnumScreenInsets extends EnumItem with end
declare extern type EnumSortOrder extends EnumItem with end

declare extern type Color3 with end
declare extern type NumberRange with
	Min: number
	Max: number
end
declare extern type UDim with
	Offset: number
	Scale: number
end
declare extern type UDim2 with
	X: UDim
	Y: UDim
end
declare extern type Vector2 with end

declare extern type Instance with
	Name: string
	Parent: Instance?
	function WaitForChild(self, name: string): Instance
	function FindFirstChild(self, name: string): Instance?
	function IsA(self, class: string): boolean
	function SetAttribute(self, name: string, value: any): ()
	function GetPropertyChangedSignal(self, name: string): RBXScriptSignal
end
declare extern type Folder extends Instance with end
declare extern type StringValue extends Instance with
	Value: string
end
declare extern type Player extends Instance with
	UserId: number
	Presence: EnumPlayerPresence
end
declare extern type RemoteEvent extends Instance with
	OnServerEvent: RBXScriptSignal
	OnClientEvent: RBXScriptSignal
	function FireClient(self, player: Player, ...: any): ()
	function FireServer(self, ...: any): ()
end
declare extern type Players extends Instance with
	LocalPlayer: Player
	PlayerAdded: RBXScriptSignal
	PlayerRemoving: RBXScriptSignal
	function GetPlayers(self): { Player }
	function GetPlayerByUserId(self, id: number): Player?
end
declare extern type DataStoreKeyInfo with
	function GetMetadata(self): { [string]: any }
end
declare extern type DataStore extends Instance with
	function UpdateAsync(self, key: string, update: (...any) -> ...any): ...any
end

declare extern type GuiObject extends Instance with
	AnchorPoint: Vector2
	AutomaticSize: EnumAutomaticSize
	BackgroundColor3: Color3
	BackgroundTransparency: number
	LayoutOrder: number
	Position: UDim2
	Size: UDim2
	Visible: boolean
end
declare extern type Frame extends GuiObject with end
declare extern type GuiButton extends GuiObject with
	Activated: RBXScriptSignal
end
declare extern type TextButton extends GuiButton with
	Text: string
	TextColor3: Color3
	TextSize: number
end
declare extern type TextLabel extends GuiObject with
	Text: string
	TextColor3: Color3
	TextSize: number
end
declare extern type ScrollingFrame extends GuiObject with
	AutomaticCanvasSize: EnumAutomaticSize
	CanvasSize: UDim2
end
declare extern type ScreenGui extends Instance with
	ResetOnSpawn: boolean
	ScreenInsets: EnumScreenInsets
end
declare extern type UIListLayout extends Instance with
	FillDirection: EnumFillDirection
	Padding: UDim
	SortOrder: EnumSortOrder
end
declare extern type UISizeConstraint extends Instance with
	MaxSize: Vector2
end

declare extern type InputAction extends Instance with
	Pressed: RBXScriptSignal
end
declare extern type InputBinding extends Instance with
	UIButton: GuiButton?
end
declare extern type AudioFader extends Instance with
	Volume: number
end
declare extern type AudioDeviceOutput extends Instance with end
declare extern type Wire extends Instance with
	SourceInstance: Instance?
	TargetInstance: Instance?
end

declare game: any
declare Enum: {
	AutomaticSize: { X: EnumAutomaticSize, XY: EnumAutomaticSize },
	FillDirection: { Horizontal: EnumFillDirection, Vertical: EnumFillDirection },
	PlayerPresence: { Connected: EnumPlayerPresence },
	PreferredInput: { Gamepad: EnumItem },
	ReceiptDecision: { Processed: EnumReceiptDecision, NotProcessedYet: EnumReceiptDecision },
	ReceiptType: { DeveloperProduct: EnumReceiptType },
	ScreenInsets: { CoreUISafeInsets: EnumScreenInsets },
	SortOrder: { LayoutOrder: EnumSortOrder },
}
-- Any class: the tests of the template build the objects with Lune, which knows the classes.
declare Instance: { new: (class: string) -> any }
declare Color3: { fromRGB: (red: number, green: number, blue: number) -> Color3 }
declare NumberRange: { new: (min: number, max: number) -> NumberRange }
declare UDim: { new: (scale: number, offset: number) -> UDim }
declare UDim2: {
	new: () -> UDim2,
	fromOffset: (x: number, y: number) -> UDim2,
	fromScale: (x: number, y: number) -> UDim2,
}
declare Vector2: { new: (x: number, y: number) -> Vector2 }
declare task: {
	wait: (seconds: number?) -> number,
	spawn: (run: (...any) -> ...any, ...any) -> thread,
	delay: (seconds: number, run: (...any) -> ...any) -> thread,
}
declare function warn(...: any): ()
