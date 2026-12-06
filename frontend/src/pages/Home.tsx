
import { useUserStore } from "@/store/userstore";
import axios from "axios";
import { serviceurl } from '../main.tsx'

import { Link, useNavigate } from "react-router-dom";
import { Workflow,Settings2, User, CreditCard, LogOut, Users, LifeBuoy, Bot, Plus, MessageSquare, Zap, ImagePlus, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChevronDown, Check } from "lucide-react";
type Message = {
  role: "user" | "assistant";
  content: string;
};

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { useagentstore } from "@/store/agentstore";
const hidescrollbar = "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const Home = () => {
  const navigate = useNavigate();
  const user = useUserStore((state) => state.user);
  const [messages, setMessages] = useState<Message[]>([]);
  const initials = (user?.name ?? "User")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
    const handleLogout = () => {
      // Clear user data from the store
      useUserStore.setState({ user: null });
      localStorage.removeItem("token");
      navigate("/login");
    };
    const selectedAgent = useagentstore((state) => state.selectedAgent);
    const setSelectedAgent = useagentstore((state) => state.setselectedAgent);
    const agents = useagentstore((state) => state.agents);
    console.log("Agents in Home:", agents);
    console.log("Selected Agent in Home:", selectedAgent);
    const [messageInput, setMessageInput] = useState("");
    const handlesubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setMessages((prevMessages) => [
        ...prevMessages,
        { role: "user", content: messageInput },
      ]);
      if(!selectedAgent){
        const {data} = await axios.post(`${serviceurl}/api/chat`, {
          message: messageInput,
        }, {headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }});
        setMessages((prevMessages) => [
          ...prevMessages,
          { role: "assistant", content: data.messages },
        ]);
        console.log("AI response:", data.messages);
        
      }
      if (!messageInput.trim()) return;
      try {
        const {data} = await axios.post(`${serviceurl}/api/chat`, {
          message: messageInput,
        }, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`
          }
        });

      }catch(error){
        console.error("Error submitting message:", error);
      }finally{
        setMessageInput("");
      }
    }


  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#080B16] text-white">
      {/* Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_0%,rgba(99,102,241,0.12),transparent_75%)]"
      />

      <div className="relative z-10 flex min-h-dvh flex-col">
        {/* Header */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/70 px-4 sm:px-6">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-white text-zinc-900">
              <Workflow size={17} />
            </span>

            <span className="text-sm font-semibold tracking-tight">
              Omni-Task
            </span>
          </Link>
          {/* Profile Dropdown */}
        <div className="flex items-center gap-3">
          <DropdownMenu>
           <DropdownMenuTrigger
                     render={
                       <Button
                         variant="ghost"
                         className="grid size-10 place-items-center rounded-lg bg-white text-zinc-900 hover:bg-gray-200"
                       >
                         <Workflow size={19} />
                       </Button>
                     }
             />

            {/* Dropdown Content */}
            <DropdownMenuContent
              align="end"
              sideOffset={10}
              className="w-56 rounded-2xl border border-white/[0.06] bg-[#111111] p-2 text-gray-300 shadow-2xl shadow-black/40"
            >
              {/* Account Section */}
              <DropdownMenuItem
                render={<Link to="/agents" />}
                className="cursor-pointer rounded-md px-2 py-2 text-sm text-gray-300 focus:bg-white/[0.06] focus:text-white"
              >
                <Bot size={16} />
                My agents
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1 bg-white/[0.12]" />
              <DropdownMenuItem
                render={<Link to="/agent/new" />}
                className="cursor-pointer rounded-md px-2 py-2 text-sm text-gray-300 focus:bg-white/[0.06] focus:text-white"
              >
                <Plus size={16} />
                Create New Agent
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1 bg-white/[0.12]" />
              <DropdownMenuItem
                render={<Link to="/integration" />}
                className="cursor-pointer rounded-md px-2 py-2 text-sm text-gray-300 focus:bg-white/[0.06] focus:text-white"
              >
                <Settings2 size={16} />
                Integration
              </DropdownMenuItem>

              {/* Team Section */}
              
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
          <DropdownMenuTrigger
                    render={
    <Button
      variant="ghost"
      className="grid size-10 place-items-center rounded-full p-0 hover:bg-slate-800/70"
    >
      {user?.image ? (
        <img
          src={user.image}
          alt="User Profile"
          className="size-9 rounded-full border border-slate-700 object-cover"
        />
      ) : (
        <span className="grid size-9 place-items-center rounded-full bg-indigo-500/15 text-sm font-semibold text-indigo-300">
          {initials}
        </span>
      )}
    </Button>
                    }
            />

            {/* Dropdown Content */}
            <DropdownMenuContent
              align="end"
              sideOffset={10}
              className="w-64 rounded-2xl border border-white/[0.06] bg-[#111111] p-2 text-gray-300 shadow-2xl shadow-black/40"
            >
              <div className="flex items-center gap-3 px-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{user?.name || "user"}</p>
                  <p className="truncate text-xs text-zinc-500">{user?.email || "email"}</p>
                </div>
                
              </div>
              <DropdownMenuSeparator className="my-1 bg-white/[0.12]" />
          
              <DropdownMenuItem
              onClick={handleLogout}
                className="cursor-pointer rounded-md px-2 py-2 text-sm text-red-400 focus:bg-red-500/10 focus:text-red-400"
              >
                <LogOut size={16} />
                Logout
              </DropdownMenuItem>

              {/* Team Section */}
              
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        </header>

        {/* Main Content */}
       
<main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">

  <section className="relative flex min-h-0 flex-1 flex-col">

    <div className={`relative min-h-0 flex-1 overflow-y-auto ${hidescrollbar}`}>

      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 sm:px-6">

        {messages.length === 0 && (

          <div className="flex flex-1 flex-col items-center justify-center text-center py-12">

            {/* Ambient background glow */}
            <div className="relative mb-8">

              <div className="absolute inset-0 rounded-full bg-violet-500/20 blur-3xl scale-150" />

              <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-white/10 bg-gradient-to-br from-violet-500/15 to-cyan-500/10 shadow-[0_0_40px_rgba(139,92,246,0.12)]">

                <Workflow
                  size={38}
                  strokeWidth={1.5}
                  className="text-violet-300"
                />

              </div>
            </div>

            {/* Welcome text */}
            <div className="max-w-xl space-y-3">

              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Welcome back,{" "}
                <span className="bg-gradient-to-r from-violet-400 via-purple-300 to-cyan-300 bg-clip-text text-transparent">
                  {user?.name?.split(" ")[0] || "User"}
                </span>
              </h2>

              <p className="text-sm sm:text-base leading-relaxed text-gray-400">
                What would you like to accomplish today?
                <br className="hidden sm:block" />
                Ask questions, build AI agents, or automate your workflow.
              </p>

            </div>

            {/* Suggestions */}
            <div className="mt-10 flex flex-wrap justify-center gap-3 max-w-xl">

              <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-sm text-gray-400">
                <Workflow size={16} className="text-violet-400" />
                Build an AI agent
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-sm text-gray-400">
                <MessageSquare size={16} className="text-cyan-400" />
                Ask a question
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-sm text-gray-400">
                <Zap size={16} className="text-amber-400" />
                Automate a task
              </div>

            </div>

            <p className="mt-12 text-xs tracking-wide text-gray-600">
              YOUR WORKSPACE · YOUR AI · YOUR WORKFLOW
            </p>

          </div>

        )}
       
{messages.map((message, index) => (
  <div
    key={index}
    className={`flex w-full gap-3 mb-7 ${
      message.role === "user" ? "justify-end" : "justify-start"
    }`}
  >
    {/* Assistant avatar */}
    {message.role === "assistant" && (
      <div className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/20 bg-gradient-to-br from-violet-500/20 to-cyan-500/10 text-violet-300 shadow-lg shadow-violet-950/20">
        <Workflow size={17} strokeWidth={1.8} />
      </div>
    )}

    {/* Message content */}
    <div
      className={`flex min-w-0 max-w-[85%] flex-col sm:max-w-[75%] ${
        message.role === "user" ? "items-end" : "items-start"
      }`}
    >
      {/* Role label */}
      <span className="mb-2 px-1 text-[11px] font-medium tracking-wide text-gray-500">
        {message.role === "user" ? "YOU" : "OMNI-TASK"}
      </span>

      {/* Message bubble */}
      <div
        className={`rounded-2xl px-4 py-3 sm:px-5 ${
          message.role === "user"
            ? "rounded-br-md border border-violet-400/20 bg-gradient-to-br from-violet-600/90 to-indigo-600/90 text-white shadow-lg shadow-violet-950/20"
            : "rounded-bl-md border border-white/[0.06] bg-[#111522] text-gray-200"
        }`}
      >
        <p className="whitespace-pre-wrap break-words text-[14px] leading-7">
          {message.content}
        </p>
      </div>
    </div>

    {/* User avatar */}
    {message.role === "user" && (
      <div className="mt-7 flex size-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.07] text-xs font-semibold text-gray-300">
        {user?.name?.charAt(0)?.toUpperCase() || "U"}
      </div>
    )}
  </div>
))}


      </div>
     
<div className="z-20 w-full shrink-0 px-4 pb-5 pt-3 sm:px-6">

  <form
  onSubmit={handlesubmit}
    className="relative mx-auto max-w-3xl overflow-hidden rounded-2xl border border-white/[0.09] bg-[#111522] shadow-[0_8px_40px_rgba(0,0,0,0.3)] transition-all duration-200 focus-within:border-violet-500/40 focus-within:shadow-[0_0_35px_rgba(139,92,246,0.09)]"
  >

    {/* Text input */}
    <div className="px-4 pt-4 sm:px-5">
      <Textarea
      onChange={(e) => setMessageInput(e.target.value)}
        value={messageInput}
        name="message"
        placeholder="Message Omni-Task..."
        className={`min-h-[65px] max-h-48 resize-none border-0 !bg-transparent px-1 py-2 text-[14px] leading-6 text-gray-200 shadow-none placeholder:text-gray-500 focus-visible:ring-0 focus-visible:ring-offset-0 sm:text-[15px] ${hidescrollbar}`}
      />
    </div>

    {/* Bottom toolbar */}
    <div className="flex items-center justify-between gap-3 px-3 pb-3 pt-2 sm:px-4">

      {/* Left actions */}
     
{/* Left actions */}
<div className="flex items-center gap-2">

  {/* Attachment Dropdown */}
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          type="button"
          variant="ghost"
          aria-label="Attach file"
          className="size-9 rounded-xl text-gray-400 hover:bg-white/[0.07] hover:text-violet-300"
        >
          <Plus size={19} />
        </Button>
      }
    />

    <DropdownMenuContent
      side="top"
      align="start"
      sideOffset={8}
      className="w-44 rounded-xl border border-white/[0.06] bg-[#111111] p-1 text-gray-300"
    >
      <DropdownMenuItem className="cursor-pointer rounded-md px-2 py-2 text-sm">
        <ImagePlus size={16} />
        Upload image
      </DropdownMenuItem>

      <DropdownMenuItem className="cursor-pointer rounded-md px-2 py-2 text-sm">
        <Plus size={16} />
        Upload file
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>

  {/* Agent Selector */}
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          type="button"
          variant="ghost"
          className="h-9 max-w-[190px] gap-2 rounded-xl border border-violet-400/20 bg-violet-500/[0.07] px-3 text-xs text-violet-300 hover:bg-violet-500/15"
        >
          <Bot size={15} />

          <span className="truncate">
            {selectedAgent?.name || "Default Chat"}
          </span>

          <ChevronDown size={14} />
        </Button>
      }
    />

    <DropdownMenuContent
      side="top"
      align="start"
      sideOffset={8}
      className="w-60 rounded-xl border border-white/[0.08] bg-[#111522] p-2 text-gray-300 shadow-xl"
    >
      <div className="px-2 py-2">
        <p className="text-xs font-semibold text-white">
          Select an Agent
        </p>
        <p className="mt-1 text-[11px] text-zinc-500">
          Choose an assistant for this conversation
        </p>
      </div>

      <DropdownMenuSeparator className="bg-white/10" />

      {/* Default Chat */}
      <DropdownMenuItem
        onClick={() => setSelectedAgent(null as unknown as Parameters<typeof setSelectedAgent>[0])}
        className="cursor-pointer rounded-lg px-2 py-2 text-sm focus:bg-white/[0.06]"
      >
        <MessageSquare size={15} />

        <span className="flex-1">Default Chat</span>

        {!selectedAgent && (
          <Check size={15} className="text-violet-400" />
        )}
      </DropdownMenuItem>

      <DropdownMenuSeparator className="bg-white/10" />

      {/* Available Agents */}
      {agents.map((agent) => (
        <DropdownMenuItem
          key={agent._id}
          onClick={() => setSelectedAgent(agent)}
          className="cursor-pointer rounded-lg px-2 py-2 text-sm focus:bg-white/[0.06]"
        >
          <Bot size={15} />

          <span className="flex-1 truncate">
            {agent.name}
          </span>

          {selectedAgent?._id === agent._id && (
            <Check size={15} className="text-violet-400" />
          )}
        </DropdownMenuItem>
      ))}
      {agents.length === 0 && (
        <p className="px-3 py-3 text-center text-xs text-zinc-500">
          No agents available
        </p>
      )}

      <DropdownMenuSeparator className="bg-white/10" />

      <DropdownMenuItem
        render={<Link to="/agents" />}
        className="cursor-pointer rounded-lg px-2 py-2 text-xs text-violet-300 focus:bg-white/[0.06]"
      >
        <Plus size={15} />
        Manage Agents
      </DropdownMenuItem>

    </DropdownMenuContent>
  </DropdownMenu>

  <div className="h-5 w-px bg-white/10" />

  <span className="hidden text-xs text-gray-500 sm:block">
    Attach files or ask anything
  </span>

</div>


      {/* Right actions */}
      <div className="flex items-center gap-2">

        <span className="hidden text-[11px] text-gray-600 sm:block">
          Enter to send
        </span>

        <Button
          type="submit"
          aria-label="Send message"
          className="grid size-10 place-items-center rounded-xl border border-violet-400/20 bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-950/30 transition-all hover:scale-105 hover:from-violet-500 hover:to-indigo-500 active:scale-95"
        >
          <Send size={17} />
        </Button>

      </div>

    </div>

  </form>

  <p className="mt-3 text-center text-[10px] tracking-wide text-gray-600">
    OMNI-TASK CAN MAKE MISTAKES. VERIFY IMPORTANT INFORMATION.
  </p>

</div>


    </div>

  </section>

</main>

      </div>
    </div>
  );
};

export default Home;
