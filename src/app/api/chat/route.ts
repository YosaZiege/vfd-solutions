import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

const DEMO_RESPONSES: Record<string, { answer: string; confidence: number; sources: { title: string; type: string; id: string }[] }> = {
  default: {
    answer: "Based on the documentation in the knowledge base, I found relevant information for your query.\n\nFor VFD troubleshooting, the most common causes of overcurrent faults during startup are:\n\n1. **Acceleration ramp too short** — increase acceleration time to reduce inrush current\n2. **Current limit set too low** — typical recommended setting is 150–175% of motor rated current\n3. **Motor cable too long** — adds capacitive load that can trigger protective trips\n4. **Ambient temperature effects** — cold temperatures increase motor and fluid resistance at startup\n\nRefer to the manufacturer documentation for exact parameter numbers for your specific drive model.",
    confidence: 0.88,
    sources: [
      { title: 'ABB ACS880 Installation and Commissioning Manual', type: 'manufacturer_doc', id: 'ci-1' },
      { title: 'Fix: ABB ACS550 Overcurrent Fault F0001 on Pump Start', type: 'field_solution', id: 'ci-4' },
    ],
  },
  abb: {
    answer: "For ABB drives, the most important parameters to check when diagnosing faults are:\n\n- **9904** — Motor control mode (ensure set correctly for your motor type)\n- **2202** — Acceleration time 1 (increase to reduce startup overcurrent)\n- **2003** — Maximum current limit\n- **1601** — Run enable\n\nThe ACS880 series uses the DDCS communication protocol for fieldbus connections. For Modbus TCP, set parameter **58.01** to 'Modbus TCP' and configure the IP address in parameters **58.10–58.13**.",
    confidence: 0.91,
    sources: [
      { title: 'ABB ACS880 Installation and Commissioning Manual', type: 'manufacturer_doc', id: 'ci-1' },
    ],
  },
  overcurrent: {
    answer: "**Overcurrent fault diagnosis checklist:**\n\n1. Check motor nameplate data matches drive configuration\n2. Verify acceleration ramp is long enough (minimum 5s for most centrifugal pumps)\n3. Inspect motor cable for insulation damage\n4. Check for mechanical blockage in the load\n5. Verify current limit parameter is set to ≥150% of motor FLA\n\nFor cold-start issues specifically, see the field solution *ABB ACS550 Overcurrent Fault F0001 on Pump Start* which describes a verified fix involving ramp time and flux optimization settings.",
    confidence: 0.94,
    sources: [
      { title: 'Fix: ABB ACS550 Overcurrent Fault F0001 on Pump Start', type: 'field_solution', id: 'ci-4' },
      { title: 'Danfoss FC302 Motor Overheating — Derating Solution', type: 'field_solution', id: 'ci-5' },
    ],
  },
};

function pickResponse(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes('abb') || lower.includes('acs')) return DEMO_RESPONSES.abb;
  if (lower.includes('overcurrent') || lower.includes('fault') || lower.includes('trip')) return DEMO_RESPONSES.overcurrent;
  return DEMO_RESPONSES.default;
}

export async function POST(request: NextRequest) {
  try {
    const { message } = await request.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    if (DEV_MODE) {
      await new Promise(r => setTimeout(r, 600));
      return NextResponse.json(pickResponse(message));
    }

    const { RagAssistant } = await import('@/lib/ragAssistant');
    const { cleanMarkdownArtifacts } = await import('@/lib/messageParser');

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'API configuration error. Please contact support.' }, { status: 500 });
    }

    const assistant = new RagAssistant(apiKey);
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Request timeout')), 50000);
    });

    const response = await Promise.race([assistant.processQuery(message), timeoutPromise]);
    if (response.answer) response.answer = cleanMarkdownArtifacts(response.answer);
    return NextResponse.json(response);
  } catch (error: any) {
    if (error.message?.includes('timeout')) {
      return NextResponse.json({ error: 'The query is taking longer than expected. Try asking a more specific question.' }, { status: 408 });
    }
    return NextResponse.json({ error: 'Failed to generate response. Please try again.' }, { status: 500 });
  }
}
