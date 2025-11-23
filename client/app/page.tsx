import FileUpload from "./components/file-upload";
import Chat from "./components/chat";

export default function Home() {
  return (
    <div className="flex h-full w-full bg-zinc-50 font-sans dark:bg-black">
      <main className="grid h-full w-full grid-cols-1 md:grid-cols-2">
        {/* Left: Upload Panel */}
        <section className="flex h-full items-center justify-center border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-black">
          <div className="w-full max-w-md">
            <h1 className="mb-4 text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
              Upload PDF
            </h1>
            <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">
              Select a PDF to start a conversation about its content.
            </p>
            <FileUpload />
          </div>
        </section>

        {/* Right: Chat Panel */}
        <section className="flex h-full min-h-0 flex-col gap-4 bg-white p-6 dark:bg-black">
          <h2 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">Chat</h2>
          <Chat />
        </section>
      </main>
    </div>
  );
}
