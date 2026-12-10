import nodemailer from 'nodemailer';

export function createSMTPDelivery(options, recipient) {
  const transport = nodemailer.createTransport(options);
  return async message => {
    const result = await transport.sendMail(message);
    if (!result.accepted?.some(address => address.toLowerCase() === recipient.toLowerCase())) {
      throw new Error('SMTP acceptance not confirmed.');
    }
  };
}
