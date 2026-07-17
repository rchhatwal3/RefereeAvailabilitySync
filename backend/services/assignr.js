import axios from 'axios';

export class AssignrService {
  constructor(apiToken, userId) {
    this.apiToken = apiToken;
    this.userId = userId;
    this.baseURL = 'https://api.assignr.com/api/v2';
  }

  async createAvailabilityBlock(siteId, blockData) {
    try {
      const response = await axios.post(
        `${this.baseURL}/users/${this.userId}/availability`,
        {
          date: blockData.date,
          start_time: blockData.startTime,
          end_time: blockData.endTime,
          available: false,
          site_id: siteId
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiToken}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      return response.data;
    } catch (error) {
      console.error('Assignr API error:', error.response?.data || error.message);
      throw error;
    }
  }

  async updateAvailabilityBlock(blockId, blockData) {
    const response = await axios.put(
      `${this.baseURL}/availability/${blockId}`,
      blockData,
      {
        headers: {
          'Authorization': `Bearer ${this.apiToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    return response.data;
  }

  async deleteAvailabilityBlock(blockId) {
    await axios.delete(
      `${this.baseURL}/availability/${blockId}`,
      {
        headers: {
          'Authorization': `Bearer ${this.apiToken}`
        }
      }
    );
  }

  async getAvailability(startDate, endDate) {
    const response = await axios.get(
      `${this.baseURL}/users/${this.userId}/availability`,
      {
        params: {
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0]
        },
        headers: {
          'Authorization': `Bearer ${this.apiToken}`
        }
      }
    );
    
    return response.data;
  }
}