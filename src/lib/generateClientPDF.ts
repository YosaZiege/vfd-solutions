import { Client } from '@/lib/hooks/useClients';

export async function generateClientPDF(client: Client): Promise<void> {
  // Dynamically import jspdf to avoid SSR issues
  const { default: jsPDF } = await import('jspdf');
  
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin;
  let yPos = 20;
  
  const addSection = (title: string, content: string | null | undefined, addSpace = true) => {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }
    
    // Section title
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(59, 130, 246); // Blue color
    doc.text(title, margin, yPos);
    yPos += 7;
    
    // Section content
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(55, 65, 81); // Gray color
    
    const text = content || 'Not specified';
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.text(lines, margin, yPos);
    yPos += lines.length * 5 + (addSpace ? 8 : 4);
  };
  
  const addLine = () => {
    doc.setDrawColor(229, 231, 235);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 8;
  };

  // Header
  doc.setFillColor(59, 130, 246);
  doc.rect(0, 0, pageWidth, 40, 'F');
  
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('Weekly Client Report', margin, 25);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`, margin, 35);
  
  yPos = 55;
  
  // Client Name (Large)
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(client.client_name, margin, yPos);
  yPos += 12;
  
  addLine();
  
  // Basic Information Section
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text('Basic Information', margin, yPos);
  yPos += 10;
  
  addSection('Site Name', client.site_name, false);
  addSection('Entity', client.entity, false);
  addSection('Address', client.address);
  
  addLine();
  
  // Contact Information
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text('Contact Information', margin, yPos);
  yPos += 10;
  
  addSection('Email', client.contact_email, false);
  addSection('Phone', client.contact_phone);
  
  addLine();
  
  // Equipment Information
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text('Equipment Information', margin, yPos);
  yPos += 10;
  
  addSection('Brands', client.brands, false);
  addSection('Equipment References', client.equipment_references, false);
  addSection('Installation Date', client.installation_date ? new Date(client.installation_date).toLocaleDateString() : null, false);
  addSection('Power Rating', client.power_rating);
  
  addLine();
  
  // Site Condition
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text('Site Condition', margin, yPos);
  yPos += 10;
  
  addSection('Assessment', client.site_condition);
  
  // Check if we need a new page for maintenance
  if (yPos > 180) {
    doc.addPage();
    yPos = 20;
  }
  
  addLine();
  
  // Maintenance Information
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text('Maintenance Information', margin, yPos);
  yPos += 10;
  
  addSection('Planned Preventive Maintenance', client.planned_preventive_maintenance);
  addSection('Completed Preventive Maintenance', client.completed_preventive_maintenance);
  addSection('Corrective Maintenance', client.corrective_maintenance);
  
  // Check if we need a new page
  if (yPos > 220) {
    doc.addPage();
    yPos = 20;
  }
  
  addLine();
  
  // Spare Parts
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text('Spare Parts', margin, yPos);
  yPos += 10;
  
  addSection('Inventory', client.spare_parts);
  
  // Notes (if any)
  if (client.notes) {
    if (yPos > 220) {
      doc.addPage();
      yPos = 20;
    }
    
    addLine();
    
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 24, 39);
    doc.text('Additional Notes', margin, yPos);
    yPos += 10;
    
    addSection('Notes', client.notes);
  }
  
  // Footer on each page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175);
    doc.text(
      `Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }
  
  // Save the PDF
  const fileName = `${client.client_name.replace(/[^a-z0-9]/gi, '_')}_Weekly_Report_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}
