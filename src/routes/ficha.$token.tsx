import { useRef, useState, type PointerEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Download, MessageCircle, ShieldCheck } from "lucide-react";
import { waLink } from "@/components/site/data";
import { Ampersand } from "@/components/site/SplitText";

export const Route = createFileRoute("/ficha/$token")({
  head: () => ({ meta: [{ title: "Ficha de atendimento | 101Clinic" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: ClientForm,
});

type Answers = Record<string, string>;
function ClientForm() {
  const { token } = Route.useParams();
  const normalizedToken = token.toLowerCase();
  const validToken = normalizedToken === "piercing" || normalizedToken === "tatuagem";
  const kind = normalizedToken === "piercing" ? "piercing" : "tatuagem";
  const title = kind === "piercing" ? "Ficha de piercing" : "Ficha de tatuagem";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [answers, setAnswers] = useState<Answers>(() => {
    const params = typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search);
    return {
      nome: params.get("cliente") || "",
      procedimento: params.get("procedimento") || "",
      ...(kind === "tatuagem"
        ? { tema: params.get("descricao") || "", tamanho: params.get("tamanho") || "", cor: params.get("complemento") || "" }
        : { joia: [params.get("descricao"), params.get("tamanho"), params.get("complemento")].filter(Boolean).join(" · ") }),
    };
  });
  const [signed, setSigned] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [saved, setSaved] = useState(false);
  const set = (key: string, value: string) => setAnswers((old) => ({ ...old, [key]: value }));
  type Field = [string, string, "text" | "date" | "tel", boolean];
  const extraFields: Field[] = kind === "tatuagem"
    ? [["tema", "Tema ou descrição da tatuagem", "text", false], ["tamanho", "Tamanho aproximado", "text", false], ["cor", "Cores / estilo", "text", false]]
    : [["joia", "Joia, tamanho e material pretendido", "text", false]];
  const fields: Field[] = [
    ["nome", "Nome completo *", "text", true], ["nascimento", "Data de nascimento *", "date", true],
    ["telefone", "Telefone / WhatsApp com DDD *", "tel", true],
    ["responsavel", "Nome do responsável legal (se aplicável)", "text", false],
    ["procedimento", kind === "piercing" ? "Local exato do piercing *" : "Região do corpo *", "text", true],
    ...extraFields,
  ];
  const health = [
    "Já teve convulsões ou episódios de desmaio?",
    "Possui doença infectocontagiosa ou hepatite?",
    "Possui vitiligo ou lúpus?",
    "Tem hipotensão (pressão baixa), anemia ou problema cardíaco?",
    "Possui problema de pele, alteração na cicatrização ou tendência a queloide?",
    "Está em tratamento médico ou faz acompanhamento de saúde atualmente?",
    "Fez cirurgia recentemente?",
    "Possui alergias (medicamentos, metais, pigmentos, cosméticos, látex, adesivos ou antissépticos)?",
    "Está grávida ou amamentando?",
    "Usa ou usou recentemente Roacutan (isotretinoína)?",
    "Tem ou já teve diagnóstico de câncer?",
    "Possui diabetes? Se sim, está controlada?",
    "Teve reação anterior a tatuagem, piercing, pigmentos ou joias?",
    "Está com ferida, irritação ou infecção na região do procedimento?",
    "Alimentou-se nas últimas 24 horas e está se sentindo bem para realizar o procedimento?",
    ...(kind === "piercing" ? ["Tem alergia conhecida a algum material de joia, especialmente níquel?"] : ["Possui alguma condição de saúde adicional que considera importante informar?"]),
  ];
  function pointerDown(e: PointerEvent<HTMLCanvasElement>) {
    const canvas=canvasRef.current; if(!canvas)return; drawing.current=true; canvas.setPointerCapture(e.pointerId);
    const ctx=canvas.getContext("2d"); if(!ctx)return; const r=canvas.getBoundingClientRect(); ctx.beginPath(); ctx.moveTo((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height);
  }
  function pointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if(!drawing.current)return; const canvas=canvasRef.current; const ctx=canvas?.getContext("2d"); if(!canvas||!ctx)return; const r=canvas.getBoundingClientRect(); ctx.lineWidth=3; ctx.lineCap="round"; ctx.strokeStyle="#0f172a"; ctx.lineTo((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height); ctx.stroke(); setSigned(true);
  }
  function clearSignature(){const c=canvasRef.current;const ctx=c?.getContext("2d");if(c&&ctx)ctx.clearRect(0,0,c.width,c.height);setSigned(false);}
  async function printForm(){
    setSaved(false);
    // Abre uma aba imediatamente para reduzir o risco de bloqueio do navegador.
    const previewWindow = window.open("about:blank", "_blank");
    try {
      const loadPdf = () => new Promise<void>((resolve, reject) => {
        if ((window as any).jspdf?.jsPDF) return resolve();
        const existing = document.querySelector<HTMLScriptElement>('script[data-jspdf]');
        if (existing) {
          existing.addEventListener("load", () => resolve(), { once: true });
          existing.addEventListener("error", () => reject(new Error("Não foi possível carregar o gerador de PDF.")), { once: true });
          return;
        }
        const script = document.createElement("script");
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js";
        script.dataset.jspdf = "true";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Não foi possível carregar o gerador de PDF."));
        document.head.appendChild(script);
      });
      await loadPdf();
      const JsPdf = (window as any).jspdf.jsPDF;
      const pdf = new JsPdf({ unit: "mm", format: "a4" });
      const margin = 15;
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      let y = 18;
      const addLine = (label: string, value: string) => {
        const text = pdf.splitTextToSize(label + value, pageWidth - margin * 2);
        const height = text.length * 5;
        if (y + height > pageHeight - margin) { pdf.addPage(); y = 18; }
        pdf.text(text, margin, y);
        y += height + 2;
      };
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(17);
      pdf.text(title + " | 101Clinic", margin, y);
      y += 10;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      addLine("Data do preenchimento: ", answers.dataFicha || new Date().toLocaleDateString("pt-BR"));
      addLine("Horário da geração: ", new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
      y += 3;
      pdf.setFont("helvetica", "bold"); pdf.text("1. Identificação e procedimento", margin, y); y += 7;
      pdf.setFont("helvetica", "normal");
      for (const [key, label] of fields) addLine(label.replace(" *", "") + ": ", answers[key] || "Não informado");
      addLine("Profissional responsável: ", answers.profissional || "Não informado");
      y += 3;
      if (y > pageHeight - 35) { pdf.addPage(); y = 18; }
      pdf.setFont("helvetica", "bold"); pdf.text("2. Saúde e segurança", margin, y); y += 7;
      pdf.setFont("helvetica", "normal");
      health.forEach((question, i) => {
        addLine((i + 1) + ". " + question + " — ", answers[`h${i}`] || "Sem resposta");
        if (answers[`d${i}`]) addLine("Detalhes: ", answers[`d${i}`]);
      });
      addLine("Observações: ", answers.obs || "Nenhuma");
      y += 3;
      if (y > pageHeight - 45) { pdf.addPage(); y = 18; }
      pdf.setFont("helvetica", "bold"); pdf.text("3. Consentimento", margin, y); y += 7;
      pdf.setFont("helvetica", "normal");
      addLine("", "Declaro que as informações fornecidas são verdadeiras e completas até onde sei, que recebi explicações sobre o procedimento, riscos, cicatrização e cuidados, e que autorizo sua realização após avaliação presencial pelo profissional.");
      addLine("Consentimento confirmado: ", accepted ? "Sim" : "Não");
      y += 3;
      if (y > pageHeight - 45) { pdf.addPage(); y = 18; }
      pdf.setFont("helvetica", "bold"); pdf.text("4. Assinatura", margin, y); y += 7;
      const signature = canvasRef.current;
      if (signature && signed) {
        pdf.addImage(signature.toDataURL("image/jpeg", 0.9), "JPEG", margin, y, 75, 19);
        y += 23;
      } else addLine("Assinatura: ", "Não registrada");
      addLine("Assinatura do responsável legal: ", "________________________________________");
      addLine("Data: ", answers.dataFicha || new Date().toLocaleDateString("pt-BR"));
      const fileName = `ficha-${kind}-101clinic.pdf`;
      const pdfBlob = pdf.output("blob");
      const pdfUrl = URL.createObjectURL(pdfBlob);

      // Inicia o download do arquivo.
      const downloadLink = document.createElement("a");
      downloadLink.href = pdfUrl;
      downloadLink.download = fileName;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();

      // Abre o PDF em outra aba quando o navegador permitir.
      if (previewWindow) {
        previewWindow.location.href = pdfUrl;
      }

      // Libera a URL temporária depois que o navegador tiver tempo de abrir/baixar.
      window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 60000);
      setSaved(true);
    } catch (error) {
      console.error(error);
      alert("Não foi possível gerar o PDF. Verifique sua conexão e tente novamente.");
    }
  }
  const fieldClass="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-cyan-600";
  if (!validToken) return <main className="flex min-h-screen items-center justify-center bg-[#f3f5f7] px-5 text-slate-900"><section className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm"><h1 className="text-2xl font-semibold">Ficha não encontrada</h1><p className="mt-3 text-sm text-slate-600">O tipo de ficha informado é inválido. Solicite um novo link à 101Clinic.</p><Link to="/" className="mt-6 inline-block text-sm text-cyan-800 underline">Voltar ao site</Link></section></main>;

  return <main className="min-h-screen bg-[#f3f5f7] px-4 py-8 text-slate-900 md:px-6">
    <article className="mx-auto max-w-3xl rounded-2xl bg-white p-5 shadow-sm md:p-9 print:max-w-none print:p-0 print:shadow-none">
      <header className="border-b border-slate-200 pb-6"><p className="font-mono text-xs uppercase tracking-[.25em] text-cyan-800">101Clinic Tattoo <Ampersand /> Body Piercing</p><h1 className="mt-3 text-3xl font-semibold">{title}</h1><p className="mt-2 text-sm text-slate-500">A equipe preparou alguns detalhes do procedimento. Confira e altere se necessário. Os campos marcados com * são obrigatórios.</p></header>
      <form onSubmit={(e)=>{e.preventDefault();printForm();}} className="space-y-8">
        <section><h2 className="text-lg font-semibold">1. Identificação e procedimento</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{fields.map(([key,label,type,required])=><label key={key} className="block text-sm font-medium">{label}<input className={fieldClass} type={type} required={required} value={answers[key]||""} onChange={e=>set(key,e.target.value)}/></label>)}</div></section>
        <section><h2 className="text-lg font-semibold">2. Saúde e segurança</h2><p className="mt-1 text-xs text-slate-500">Responda conforme seu conhecimento. Se preferir, converse diretamente com o profissional.</p><div className="mt-4 space-y-4">{health.map((q,i)=><div key={q} className="rounded-xl border border-slate-200 p-4"><p className="text-sm font-medium">{q}</p><div className="mt-3 flex flex-wrap gap-4 text-sm">{["Não","Sim","Não sei / Prefiro conversar"].map(v=><label key={v} className="flex items-center gap-2"><input type="radio" name={`h${i}`} required value={v} checked={answers[`h${i}`]===v} onChange={()=>set(`h${i}`,v)}/>{v}</label>)}</div><textarea className={fieldClass} rows={2} placeholder="Detalhes (opcional)" value={answers[`d${i}`]||""} onChange={e=>set(`d${i}`,e.target.value)}/></div>)}</div><label className="mt-4 block text-sm font-medium">Observações que deseja informar<textarea className={fieldClass} rows={3} value={answers["obs"]||""} onChange={e=>set("obs",e.target.value)}/></label></section>
        <section><h2 className="text-lg font-semibold">3. Orientações e consentimento</h2><div className="mt-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">Declaro que compreendo que a tatuagem é permanente e que qualquer procedimento de tatuagem ou piercing deve seguir as normas de biossegurança. Recebi explicações sobre o procedimento, materiais utilizados, higiene, riscos relevantes, cicatrização e cuidados antes e depois. Tive oportunidade de fazer perguntas e esclarecer minhas dúvidas. Declaro que as respostas desta ficha são verdadeiras e completas até onde sei e comprometo-me a seguir as orientações de cuidados fornecidas pela 101Clinic. Autorizo a realização do procedimento descrito, após avaliação e confirmação presencial pelo profissional. As respostas são um autorrelato e não substituem avaliação de saúde.</div><label className="mt-4 flex items-start gap-3 text-sm"><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)} className="mt-1"/><span>Li e compreendi as informações acima e confirmo meu consentimento. *</span></label></section>
        <section><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">4. Assinatura</h2><button type="button" onClick={clearSignature} className="text-xs text-cyan-800 underline print:hidden">Limpar assinatura</button></div><p className="mt-1 text-xs text-slate-500">Assine com o dedo ou mouse no quadro abaixo.</p><p className="mt-2 rounded-lg bg-cyan-50 p-3 text-xs leading-5 text-cyan-950">Para validar a autorização de atendimento de menor de idade, a 101Clinic poderá solicitar os documentos do menor e dos pais ou responsáveis legais. Envie somente pelo canal oficial da clínica e confirme previamente quais documentos são necessários.</p><canvas ref={canvasRef} width={900} height={220} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>drawing.current=false} onPointerCancel={()=>drawing.current=false} className="mt-3 h-40 w-full touch-none rounded-xl border border-dashed border-slate-300 bg-white"/><p className="mt-2 text-xs text-slate-500">Assinatura desenhada: {signed?"registrada neste formulário":"pendente"}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">Data do preenchimento<input className={fieldClass} type="date" value={answers["dataFicha"]||new Date().toISOString().slice(0,10)} onChange={e=>set("dataFicha",e.target.value)}/></label><label className="text-sm">Profissional responsável<input className={fieldClass} value={answers["profissional"]||""} onChange={e=>set("profissional",e.target.value)} placeholder="Nome do profissional"/></label></div><p className="mt-3 text-sm">Data: {new Date().toLocaleDateString("pt-BR")} · Horário: {new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</p><p className="mt-3 text-sm">Assinatura do responsável legal (quando aplicável): ____________________________________</p></section>
        <section className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-cyan-950">
          <h2 className="font-semibold">Validação da autorização para menor de idade</h2>
          <p className="mt-2">Para validar a autorização, pedimos que tire fotos nítidas e de boa qualidade dos seguintes documentos:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>RG ou certidão de nascimento do seu filho(a), frente e verso (quando houver).</li>
            <li>RG ou CNH dos pais ou responsáveis legais, frente e verso.</li>
          </ul>
          <p className="mt-3 font-semibold">Pais, não se esqueçam de assinar o formulário e enviá-lo pelo WhatsApp junto com as fotos dos documentos solicitados.</p>
          <p className="mt-2 text-xs">Envie documentos somente pelo WhatsApp oficial da 101Clinic e apenas quando necessários para validar a autorização. Não envie documentos de terceiros sem autorização.</p>
        </section>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"><ShieldCheck className="mb-2" size={18}/> Este formulário não envia nem armazena suas respostas no site. Salve ou baixe o PDF no seu aparelho e confira se todas as informações e a assinatura estão corretas. A assinatura desenhada é uma confirmação visual e pode não atender, sozinha, a todos os requisitos legais.</div>
        <section className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-cyan-950">
          <h2 className="font-semibold">Atenção: envio da ficha à 101Clinic</h2>
          <p className="mt-2">Depois que o PDF for baixado, abra o arquivo e confira se o documento está completo e legível. Em seguida, volte a esta conversa e anexe o PDF no WhatsApp oficial da 101Clinic, junto com uma foto legível do seu documento de identificação (RG ou CPF). Se o atendimento for de menor de idade, envie também os documentos do menor e do responsável legal, conforme orientação da clínica.</p>
          <p className="mt-2 text-xs">Envie documentos somente pelo WhatsApp oficial da 101Clinic e apenas os documentos necessários. Confira se está enviando os arquivos corretos antes de confirmar o envio.</p>
        </section>
        <div className="flex flex-col gap-3 sm:flex-row print:hidden"><button type="submit" disabled={!signed||!accepted} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white disabled:opacity-40"><Download size={17}/> Baixar e abrir PDF</button><a href={waLink(`Olá, 101Clinic! Preenchi e assinei minha ficha de ${kind}. Estou anexando o PDF. ${"Se solicitado pela clínica, também enviarei a foto do meu documento de identificação."}`)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold"><MessageCircle size={17}/> Enviar ficha via WhatsApp</a></div>
        {saved&&<p className="text-sm text-emerald-700 print:hidden"><CheckCircle2 className="mr-2 inline" size={16}/> PDF baixado! Abra o arquivo no seu aparelho, confira a ficha e anexe-o na conversa do WhatsApp para enviar à 101Clinic.</p>}
      </form>
      <footer className="mt-8 border-t border-slate-200 pt-5 text-xs text-slate-400 print:mt-5">101Clinic · Documento preenchido pelo cliente · Guarde o PDF em local protegido.</footer>
      <div className="mt-6 print:hidden"><Link to="/" className="text-sm text-cyan-800 underline">Voltar ao site</Link></div>
    </article>
  </main>;
}

// Commit de sincronização do botão de download do PDF.
